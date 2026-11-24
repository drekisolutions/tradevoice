import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInvoiceHtml,
  buildSmsUri,
  buildWhatsAppUri,
  calculateInvoiceTotals,
  canCreateInvoice,
  computeLedgerSummary,
  escapeHtml,
  formatCents,
  formatInvoiceNumber,
  isInvoiceOverdue,
  remainingFreeInvoices,
  renderLeadTemplate,
} from '../lib/invoiceMath.ts';
import type { BusinessProfile, Invoice, LineItem } from '../lib/types.ts';

const SAMPLE_PROFILE: BusinessProfile = {
  id: 'bp-1',
  user_id: 'user-1',
  trade_name: 'Miller Plumbing & Drain',
  owner_name: 'Dave Miller',
  phone: '(555) 234-5678',
  email: 'dave@millerplumbing.example',
  trade_category: 'plumber',
  tax_rate_percent: 8.25,
  invoice_prefix: '2026',
  next_invoice_number: 1,
  payment_link_url: 'https://pay.example.com/miller',
  invoices_created_count: 1,
  created_at: '2026-11-23T10:00:00Z',
  updated_at: '2026-11-23T10:00:00Z',
};

function makeInvoice(overrides: Partial<Invoice> = {}): Invoice {
  const items: LineItem[] = overrides.line_items ?? [
    { id: '1', description: 'Labor', category: 'labor', quantity: 2, unit_price_cents: 9500 },
    { id: '2', description: 'Valve', category: 'parts', quantity: 1, unit_price_cents: 14500 },
  ];
  const totals = calculateInvoiceTotals(items, overrides.tax_rate_percent ?? 8.25);
  return {
    id: 'inv-1',
    user_id: 'user-1',
    invoice_number: '#2026-001',
    status: 'draft',
    client_name: 'Mike Johnson',
    client_phone: '555-0192',
    job_summary: 'Water heater valve replacement',
    line_items: items,
    subtotal_cents: totals.subtotalCents,
    tax_rate_percent: 8.25,
    tax_cents: totals.taxCents,
    total_cents: totals.totalCents,
    due_date: '2026-11-30',
    parse_source: 'local-regex',
    created_at: '2026-11-23T10:00:00Z',
    updated_at: '2026-11-23T10:00:00Z',
    ...overrides,
  };
}

describe('invoiceMath financial arithmetic & formatting', () => {
  it('calculates integer cents subtotal, tax rounding, and grand total accurately', () => {
    const items: LineItem[] = [
      { id: '1', description: 'Diagnostic', category: 'labor', quantity: 1.5, unit_price_cents: 9500 }, // 14250
      { id: '2', description: 'Capacitor', category: 'parts', quantity: 1, unit_price_cents: 3333 }, // 3333
    ];
    // subtotal = 17583 cents, tax @ 8.25% = 1450.5975 -> 1451 cents
    const totals = calculateInvoiceTotals(items, 8.25);
    assert.equal(totals.subtotalCents, 17583);
    assert.equal(totals.taxCents, 1451);
    assert.equal(totals.totalCents, 19034);
  });

  it('formats cents and invoice numbers properly', () => {
    assert.equal(formatCents(0), '$0.00');
    assert.equal(formatCents(19034), '$190.34');
    assert.equal(formatCents(123456), '$1,234.56');
    assert.equal(formatCents(-450), '-$4.50');

    assert.equal(formatInvoiceNumber('2026', 1), '#2026-001');
    assert.equal(formatInvoiceNumber('#2026', 42), '#2026-042');
    assert.equal(formatInvoiceNumber('TV', 1205), '#TV-1205');
  });
});

describe('overdue and ledger summary computation', () => {
  it('identifies overdue only when status is sent and due_date < todayIso', () => {
    assert.equal(isInvoiceOverdue({ status: 'sent', due_date: '2026-11-22' }, '2026-11-23'), true);
    assert.equal(isInvoiceOverdue({ status: 'sent', due_date: '2026-11-23' }, '2026-11-23'), false);
    assert.equal(isInvoiceOverdue({ status: 'draft', due_date: '2026-11-20' }, '2026-11-23'), false);
    assert.equal(isInvoiceOverdue({ status: 'paid', due_date: '2026-11-20' }, '2026-11-23'), false);
  });

  it('computes live ledger totals strictly from persisted invoices (zero when empty)', () => {
    const emptySummary = computeLedgerSummary([], '2026-11-23');
    assert.deepEqual(emptySummary, {
      paidCents: 0,
      unpaidCents: 0,
      overdueCents: 0,
      paidCount: 0,
      unpaidCount: 0,
      overdueCount: 0,
    });

    const invoices: Invoice[] = [
      makeInvoice({ id: '1', status: 'paid', total_cents: 50000, due_date: '2026-11-01' }),
      makeInvoice({ id: '2', status: 'draft', total_cents: 12000, due_date: '2026-11-10' }),
      makeInvoice({ id: '3', status: 'sent', total_cents: 30000, due_date: '2026-11-20' }), // overdue
      makeInvoice({ id: '4', status: 'sent', total_cents: 15000, due_date: '2026-11-28' }), // not overdue
    ];

    const summary = computeLedgerSummary(invoices, '2026-11-23');
    assert.deepEqual(summary, {
      paidCents: 50000,
      unpaidCents: 57000,
      overdueCents: 30000,
      paidCount: 1,
      unpaidCount: 3,
      overdueCount: 1,
    });
  });
});

describe('free quota enforcement', () => {
  it('allows 0 and 1 created invoices on free, blocks at 2, and always allows premium', () => {
    assert.equal(canCreateInvoice('free', 0), true);
    assert.equal(canCreateInvoice('free', 1), true);
    assert.equal(canCreateInvoice('free', 2), false);
    assert.equal(canCreateInvoice('free', 5), false);

    assert.equal(remainingFreeInvoices('free', 0), 2);
    assert.equal(remainingFreeInvoices('free', 1), 1);
    assert.equal(remainingFreeInvoices('free', 2), 0);
    assert.equal(remainingFreeInvoices('free', 9), 0);

    assert.equal(canCreateInvoice('premium', 0), true);
    assert.equal(canCreateInvoice('premium', 2), true);
    assert.equal(canCreateInvoice('premium', 100), true);
    assert.equal(remainingFreeInvoices('premium', 2), Infinity);
  });
});

describe('lead template interpolation & SMS/WhatsApp URI builders', () => {
  it('interpolates owner_name, trade_name, payment_link, and eta tokens', () => {
    const rendered = renderLeadTemplate(
      'Hey, {owner_name} from {trade_name} here. Back in {eta}. Pay online: {payment_link}',
      SAMPLE_PROFILE,
      '15 minutes'
    );
    assert.equal(
      rendered,
      'Hey, Dave Miller from Miller Plumbing & Drain here. Back in 15 minutes. Pay online: https://pay.example.com/miller'
    );
  });

  it('builds properly encoded SMS and WhatsApp URIs', () => {
    const sms = buildSmsUri('(555) 234-5678', 'Invoice #2026-001 ready & due!');
    assert.equal(
      sms,
      'sms:5552345678?body=Invoice%20%232026-001%20ready%20%26%20due!'
    );

    const iosSms = buildSmsUri('+1 (555) 234-5678', 'Hi', 'ios');
    assert.equal(iosSms, 'sms:+15552345678&body=Hi');

    const wa = buildWhatsAppUri('(555) 234-5678', 'Hello & welcome');
    assert.equal(wa, 'https://wa.me/15552345678?text=Hello%20%26%20welcome');

    const waEmptyPhone = buildWhatsAppUri('', 'Hello');
    assert.equal(waEmptyPhone, 'https://wa.me/?text=Hello');
  });
});

describe('HTML invoice generator & XSS protection', () => {
  it('escapes HTML special characters and strips unsafe javascript: payment links', () => {
    assert.equal(escapeHtml('<script>"alert(\'x\')&</script>'), '&lt;script&gt;&quot;alert(&#39;x&#39;)&amp;&lt;/script&gt;');

    const xssInvoice = makeInvoice({
      client_name: '<img src=x onerror=alert(1)>',
      job_summary: 'Replaced <pipe> & "valve"',
      line_items: [
        {
          id: '1',
          description: '<script>evil()</script>Copper Pipe',
          category: 'parts',
          quantity: 1,
          unit_price_cents: 10000,
        },
      ],
    });
    const xssProfile: BusinessProfile = {
      ...SAMPLE_PROFILE,
      trade_name: '<b>Bob & Sons</b>',
      payment_link_url: 'javascript:alert(1)',
    };

    const html = buildInvoiceHtml(xssInvoice, xssProfile);
    assert.ok(!html.includes('<script>evil()'));
    assert.ok(!html.includes('<img src=x'));
    assert.ok(!html.includes('href="javascript:'));
    assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
    assert.ok(html.includes('&lt;b&gt;Bob &amp; Sons&lt;/b&gt;'));
    assert.ok(html.includes('#2026-001'));
    assert.ok(html.includes('$108.25'));
  });
});
