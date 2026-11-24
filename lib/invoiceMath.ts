import { FREE_INVOICE_LIMIT } from './types.ts';
import type {
  BusinessProfile,
  Invoice,
  InvoiceTotals,
  LedgerSummary,
  LineItem,
  PlanTier,
} from './types.ts';

export function calculateInvoiceTotals(
  lineItems: LineItem[],
  taxRatePercent: number
): InvoiceTotals {
  let subtotalCents = 0;
  for (const item of lineItems) {
    const qty = Number.isFinite(item.quantity) && item.quantity > 0 ? item.quantity : 0;
    const unitCents =
      Number.isFinite(item.unit_price_cents) && item.unit_price_cents >= 0
        ? Math.round(item.unit_price_cents)
        : 0;
    subtotalCents += Math.round(qty * unitCents);
  }

  const safeTaxRate =
    Number.isFinite(taxRatePercent) && taxRatePercent > 0 ? taxRatePercent : 0;
  const taxCents = Math.round((subtotalCents * safeTaxRate) / 100);
  const totalCents = subtotalCents + taxCents;

  return {
    subtotalCents,
    taxCents,
    totalCents,
  };
}

export function formatCents(cents: number): string {
  const safeCents = Number.isFinite(cents) ? Math.round(cents) : 0;
  const sign = safeCents < 0 ? '-' : '';
  const absDollars = Math.abs(safeCents) / 100;
  return `${sign}$${absDollars.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatInvoiceNumber(prefix: string, sequenceNumber: number): string {
  const cleanPrefix = prefix.replace(/^#+/, '').trim() || '2026';
  const safeSeq = Number.isFinite(sequenceNumber) && sequenceNumber >= 1 ? Math.floor(sequenceNumber) : 1;
  return `#${cleanPrefix}-${String(safeSeq).padStart(3, '0')}`;
}

export function isInvoiceOverdue(
  invoice: Pick<Invoice, 'status' | 'due_date'>,
  todayIso: string = new Date().toISOString().slice(0, 10)
): boolean {
  if (invoice.status !== 'sent') return false;
  if (!invoice.due_date) return false;
  return invoice.due_date < todayIso;
}

export function computeLedgerSummary(
  invoices: Invoice[],
  todayIso: string = new Date().toISOString().slice(0, 10)
): LedgerSummary {
  let paidCents = 0;
  let unpaidCents = 0;
  let overdueCents = 0;
  let paidCount = 0;
  let unpaidCount = 0;
  let overdueCount = 0;

  for (const inv of invoices) {
    const amount = Number.isFinite(inv.total_cents) ? Math.round(inv.total_cents) : 0;
    if (inv.status === 'paid') {
      paidCents += amount;
      paidCount += 1;
    } else if (inv.status === 'draft' || inv.status === 'sent') {
      unpaidCents += amount;
      unpaidCount += 1;
      if (isInvoiceOverdue(inv, todayIso)) {
        overdueCents += amount;
        overdueCount += 1;
      }
    }
  }

  return {
    paidCents,
    unpaidCents,
    overdueCents,
    paidCount,
    unpaidCount,
    overdueCount,
  };
}

export function canCreateInvoice(plan: PlanTier, invoicesCreatedCount: number): boolean {
  if (plan === 'premium') return true;
  const count = Number.isFinite(invoicesCreatedCount) ? Math.max(0, invoicesCreatedCount) : 0;
  return count < FREE_INVOICE_LIMIT;
}

export function remainingFreeInvoices(plan: PlanTier, invoicesCreatedCount: number): number {
  if (plan === 'premium') return Infinity;
  const count = Number.isFinite(invoicesCreatedCount) ? Math.max(0, invoicesCreatedCount) : 0;
  return Math.max(0, FREE_INVOICE_LIMIT - count);
}

export function renderLeadTemplate(
  bodyTemplate: string,
  profile: Pick<BusinessProfile, 'owner_name' | 'trade_name' | 'payment_link_url'>,
  eta?: string
): string {
  const ownerName = profile.owner_name?.trim() || 'your technician';
  const tradeName = profile.trade_name?.trim() || 'our shop';
  const paymentLink = profile.payment_link_url?.trim() || '';
  const etaValue = eta?.trim() || 'shortly';

  return bodyTemplate
    .replace(/\{owner_name\}/g, ownerName)
    .replace(/\{trade_name\}/g, tradeName)
    .replace(/\{payment_link\}/g, paymentLink)
    .replace(/\{eta\}/g, etaValue)
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function sanitizePhoneForSms(phone: string): string {
  const trimmed = phone.trim();
  if (!trimmed) return '';
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  return hasPlus ? `+${digits}` : digits;
}

export function buildSmsUri(
  phone: string,
  body: string,
  platform: 'android' | 'ios' = 'android'
): string {
  const cleanPhone = sanitizePhoneForSms(phone);
  const separator = platform === 'ios' ? '&' : '?';
  return `sms:${cleanPhone}${separator}body=${encodeURIComponent(body)}`;
}

export function buildWhatsAppUri(phone: string, body: string): string {
  const digits = phone.replace(/\D/g, '');
  const normalized = digits.length === 10 ? `1${digits}` : digits;
  const base = normalized ? `https://wa.me/${normalized}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(body)}`;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHttpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Reject malformed or dangerous schemes (e.g. javascript:)
  }
  return '';
}

function getStatusBadgeMeta(invoice: Invoice): { label: string; color: string; bg: string } {
  if (invoice.status === 'paid') {
    return { label: 'PAID', color: '#15803D', bg: '#DCFCE7' };
  }
  if (isInvoiceOverdue(invoice)) {
    return { label: 'OVERDUE', color: '#B91C1C', bg: '#FEE2E2' };
  }
  if (invoice.status === 'sent') {
    return { label: 'SENT', color: '#B45309', bg: '#FEF3C7' };
  }
  return { label: 'DRAFT', color: '#0369A1', bg: '#E0F2FE' };
}

export function buildInvoiceHtml(invoice: Invoice, profile: BusinessProfile): string {
  const totals = calculateInvoiceTotals(invoice.line_items, invoice.tax_rate_percent);
  const subtotalCents = invoice.line_items.length > 0 ? totals.subtotalCents : invoice.subtotal_cents;
  const taxCents = invoice.line_items.length > 0 ? totals.taxCents : invoice.tax_cents;
  const totalCents = invoice.line_items.length > 0 ? totals.totalCents : invoice.total_cents;

  const badge = getStatusBadgeMeta(invoice);
  const safeTradeName = escapeHtml(profile.trade_name || 'TradeVoice Shop');
  const safeOwnerName = escapeHtml(profile.owner_name || '');
  const safeShopPhone = escapeHtml(profile.phone || '');
  const safeShopEmail = escapeHtml(profile.email || '');
  const safeInvoiceNumber = escapeHtml(invoice.invoice_number || '#2026-001');
  const safeClientName = escapeHtml(invoice.client_name || 'Valued Customer');
  const safeClientPhone = escapeHtml(invoice.client_phone || '');
  const safeClientEmail = escapeHtml(invoice.client_email || '');
  const safeDueDate = escapeHtml(invoice.due_date || '');
  const safeIssuedDate = escapeHtml((invoice.created_at || new Date().toISOString()).slice(0, 10));
  const safeSummary = escapeHtml(invoice.job_summary || '');

  const rawPaymentUrl = profile.payment_link_url?.trim() || '';
  const safePaymentHref = sanitizeHttpUrl(rawPaymentUrl);
  const safePaymentDisplay = escapeHtml(rawPaymentUrl);

  const lineRowsHtml = invoice.line_items
    .map((item) => {
      const qty = Number.isFinite(item.quantity) && item.quantity > 0 ? item.quantity : 1;
      const lineTotal = Math.round(qty * item.unit_price_cents);
      const safeDesc = escapeHtml(item.description || 'Service Item');
      const safeCat = escapeHtml(item.category.toUpperCase());
      const qtyLabel = Number.isInteger(qty) ? String(qty) : qty.toFixed(2).replace(/\.?0+$/, '');
      return `
        <tr>
          <td class="col-cat"><span class="cat-badge cat-${escapeHtml(item.category)}">${safeCat}</span></td>
          <td class="col-desc">${safeDesc}</td>
          <td class="col-qty mono">${qtyLabel}</td>
          <td class="col-rate mono">${formatCents(item.unit_price_cents)}</td>
          <td class="col-amount mono">${formatCents(lineTotal)}</td>
        </tr>`;
    })
    .join('\n');

  const paymentBlockHtml = safePaymentDisplay
    ? `<div class="payment-box">
        <div class="payment-label">PAY ONLINE</div>
        ${
          safePaymentHref
            ? `<a class="payment-link" href="${escapeHtml(safePaymentHref)}">${safePaymentDisplay}</a>`
            : `<span class="payment-text">${safePaymentDisplay}</span>`
        }
      </div>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Invoice ${safeInvoiceNumber} — ${safeTradeName}</title>
  <style>
    @page { size: letter; margin: 16mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      background: #F5F3EE;
      color: #181614;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .ticket {
      max-width: 760px;
      margin: 0 auto;
      background: #FAF7F0;
      border: 2px solid #181614;
      border-top: 6px solid #EA580C;
      padding: 28px;
    }
    .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-variant-numeric: tabular-nums;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      padding-bottom: 18px;
      border-bottom: 2px solid #181614;
    }
    .shop-name {
      margin: 0 0 4px 0;
      font-size: 24px;
      font-weight: 800;
      letter-spacing: -0.02em;
      text-transform: uppercase;
    }
    .shop-meta {
      font-size: 13px;
      line-height: 1.5;
      color: #44403C;
    }
    .invoice-meta {
      text-align: right;
    }
    .invoice-num {
      font-size: 22px;
      font-weight: 700;
      color: #181614;
    }
    .status-stamp {
      display: inline-block;
      margin-top: 6px;
      padding: 3px 10px;
      border: 2px solid ${badge.color};
      color: ${badge.color};
      background: ${badge.bg};
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.08em;
      border-radius: 4px;
    }
    .dates {
      margin-top: 8px;
      font-size: 12px;
      color: #57534E;
      line-height: 1.5;
    }
    .bill-section {
      display: flex;
      justify-content: space-between;
      gap: 20px;
      padding: 16px 0;
      border-bottom: 1.5px solid #D6D1C7;
    }
    .section-label {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #57534E;
      text-transform: uppercase;
      margin-bottom: 4px;
    }
    .client-name {
      font-size: 18px;
      font-weight: 700;
      margin-bottom: 2px;
    }
    .client-detail {
      font-size: 13px;
      color: #44403C;
    }
    .summary-box {
      margin-top: 12px;
      padding: 10px 12px;
      background: #FFFFFF;
      border: 1px solid #D6D1C7;
      border-left: 4px solid #EA580C;
      font-size: 13px;
      color: #44403C;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 18px;
    }
    th {
      text-align: left;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #57534E;
      padding: 8px 6px;
      border-bottom: 2px solid #181614;
    }
    th.num, td.col-qty, td.col-rate, td.col-amount {
      text-align: right;
    }
    td {
      padding: 10px 6px;
      border-bottom: 1px solid #D6D1C7;
      font-size: 14px;
      vertical-align: middle;
    }
    .col-cat { width: 76px; }
    .col-qty { width: 64px; }
    .col-rate { width: 100px; }
    .col-amount { width: 110px; font-weight: 700; }
    .cat-badge {
      display: inline-block;
      padding: 2px 6px;
      font-size: 10px;
      font-weight: 700;
      border-radius: 3px;
      letter-spacing: 0.05em;
    }
    .cat-labor { background: #FFF7ED; color: #C2410C; border: 1px solid #FDBA74; }
    .cat-parts { background: #E0F2FE; color: #0369A1; border: 1px solid #0369A1; }
    .cat-fee { background: #F5F3EE; color: #44403C; border: 1px solid #C2BBB0; }
    .totals-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: 18px;
    }
    .totals {
      width: 280px;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      padding: 5px 0;
      font-size: 14px;
      color: #44403C;
    }
    .grand-total {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-top: 8px;
      padding-top: 10px;
      border-top: 2px solid #181614;
      border-bottom: 4px double #181614;
      padding-bottom: 8px;
      font-size: 18px;
      font-weight: 800;
      color: #181614;
    }
    .grand-total .mono {
      font-size: 22px;
    }
    .payment-box {
      margin-top: 20px;
      padding: 12px 14px;
      background: #FFF7ED;
      border: 1.5px solid #EA580C;
      border-radius: 6px;
    }
    .payment-label {
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.08em;
      color: #C2410C;
      margin-bottom: 4px;
    }
    .payment-link, .payment-text {
      font-size: 13px;
      font-weight: 600;
      color: #181614;
      word-break: break-all;
    }
    .footer {
      margin-top: 24px;
      padding-top: 12px;
      border-top: 1px dashed #C2BBB0;
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: #57534E;
    }
  </style>
</head>
<body>
  <div class="ticket">
    <div class="header">
      <div>
        <h1 class="shop-name">${safeTradeName}</h1>
        <div class="shop-meta">
          ${safeOwnerName ? `<div>${safeOwnerName}</div>` : ''}
          ${safeShopPhone ? `<div class="mono">${safeShopPhone}</div>` : ''}
          ${safeShopEmail ? `<div>${safeShopEmail}</div>` : ''}
        </div>
      </div>
      <div class="invoice-meta">
        <div class="invoice-num mono">${safeInvoiceNumber}</div>
        <div class="status-stamp">${badge.label}</div>
        <div class="dates mono">
          <div>ISSUED: ${safeIssuedDate}</div>
          <div>DUE: ${safeDueDate}</div>
        </div>
      </div>
    </div>

    <div class="bill-section">
      <div>
        <div class="section-label">Bill To</div>
        <div class="client-name">${safeClientName}</div>
        ${safeClientPhone ? `<div class="client-detail mono">${safeClientPhone}</div>` : ''}
        ${safeClientEmail ? `<div class="client-detail">${safeClientEmail}</div>` : ''}
      </div>
    </div>

    ${safeSummary ? `<div class="summary-box"><strong>Work Summary:</strong> ${safeSummary}</div>` : ''}

    <table>
      <thead>
        <tr>
          <th>Type</th>
          <th>Description</th>
          <th class="num">Qty</th>
          <th class="num">Rate</th>
          <th class="num">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${lineRowsHtml}
      </tbody>
    </table>

    <div class="totals-wrap">
      <div class="totals">
        <div class="total-row">
          <span>Subtotal</span>
          <span class="mono">${formatCents(subtotalCents)}</span>
        </div>
        <div class="total-row">
          <span>Tax (${Number(invoice.tax_rate_percent || 0).toFixed(2).replace(/\.?0+$/, '') || '0'}%)</span>
          <span class="mono">${formatCents(taxCents)}</span>
        </div>
        <div class="grand-total">
          <span>TOTAL DUE</span>
          <span class="mono">${formatCents(totalCents)}</span>
        </div>
      </div>
    </div>

    ${paymentBlockHtml}

    <div class="footer">
      <span>Thank you for your business.</span>
      <span class="mono">Generated with TradeVoice</span>
    </div>
  </div>
</body>
</html>`;
}
