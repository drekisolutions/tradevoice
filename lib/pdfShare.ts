import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { showAlert } from './confirm';
import { detectSmsPlatform } from './iosPwa';
import {
  buildInvoiceHtml,
  buildSmsUri,
  buildWhatsAppUri,
  formatCents,
  isInvoiceOverdue,
  renderLeadTemplate,
} from './invoiceMath';
import type { BusinessProfile, Invoice, LeadTemplate, RecoveryChannel } from './types';

export interface ShareActionResult {
  ok: boolean;
  uri?: string;
  shared?: boolean;
  fallbackCopied?: boolean;
  error?: string;
}

export function getSmsPlatform(): 'android' | 'ios' {
  return detectSmsPlatform(Platform.OS);
}

function printHtmlInWebIframe(html: string): Promise<boolean> {
  if (typeof document === 'undefined') {
    return Promise.resolve(false);
  }

  return new Promise((resolve) => {
    try {
      const iframe = document.createElement('iframe');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.opacity = '0';
      iframe.style.pointerEvents = 'none';
      document.body.appendChild(iframe);

      const frameWin = iframe.contentWindow;
      const frameDoc = frameWin?.document;
      if (!frameWin || !frameDoc) {
        iframe.remove();
        resolve(false);
        return;
      }

      const cleanup = () => {
        try {
          frameWin.removeEventListener('afterprint', cleanup);
        } catch {
          // Ignore listener removal errors
        }
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      };

      frameWin.addEventListener('afterprint', cleanup);
      setTimeout(cleanup, 60_000);

      frameDoc.open();
      frameDoc.write(html);
      frameDoc.close();

      setTimeout(() => {
        try {
          frameWin.focus();
          frameWin.print();
          resolve(true);
        } catch {
          cleanup();
          resolve(false);
        }
      }, 120);
    } catch {
      resolve(false);
    }
  });
}

async function openUriOrCopyMessage(
  uri: string,
  plainMessage: string,
  channelLabel: string
): Promise<ShareActionResult> {
  try {
    const supported = await Linking.canOpenURL(uri).catch(() => false);
    if (supported || Platform.OS === 'web') {
      await Linking.openURL(uri);
      return { ok: true };
    }
  } catch {
    // Fall through to clipboard fallback
  }

  try {
    await Clipboard.setStringAsync(plainMessage);
    showAlert(
      `${channelLabel} Unavailable`,
      `Could not open ${channelLabel} on this device. The message was copied to your clipboard.`
    );
    return { ok: true, fallbackCopied: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : `Unable to open ${channelLabel}.`;
    showAlert('Share Failed', message);
    return { ok: false, error: message };
  }
}

export function formatInvoiceSummaryMessage(
  invoice: Invoice,
  profile: BusinessProfile
): string {
  const shopName = profile.trade_name?.trim() || profile.owner_name?.trim() || 'Your Contractor';
  const clientGreeting = invoice.client_name?.trim()
    ? `Hi ${invoice.client_name.trim()},`
    : 'Hi there,';
  const totalFormatted = formatCents(invoice.total_cents);
  const duePart = invoice.due_date ? `Due: ${invoice.due_date}.` : '';
  const paymentLink = profile.payment_link_url?.trim();
  const payPart = paymentLink ? `Pay online: ${paymentLink}` : '';

  return [
    `${clientGreeting} here is your invoice ${invoice.invoice_number} from ${shopName} for ${totalFormatted}.`,
    duePart,
    payPart,
    'Thank you for your business!',
  ]
    .filter(Boolean)
    .join(' ');
}

export async function exportAndShareInvoicePdf(
  invoice: Invoice,
  profile: BusinessProfile
): Promise<ShareActionResult> {
  try {
    const html = buildInvoiceHtml(invoice, profile);

    if (Platform.OS === 'web') {
      const printedViaIframe = await printHtmlInWebIframe(html);
      if (!printedViaIframe) {
        await Print.printAsync({ html });
      }
      return { ok: true, shared: true };
    }

    const { uri } = await Print.printToFileAsync({ html });
    const sharingAvailable = await Sharing.isAvailableAsync();
    if (sharingAvailable) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: `Share Invoice ${invoice.invoice_number}`,
        UTI: 'com.adobe.pdf',
      });
      return { ok: true, uri, shared: true };
    }

    showAlert('PDF Saved', `Invoice PDF created at: ${uri}`);
    return { ok: true, uri, shared: false };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to generate invoice PDF.';
    showAlert('PDF Export Error', message);
    return { ok: false, error: message };
  }
}

export async function sendInvoiceViaSms(
  invoice: Invoice,
  profile: BusinessProfile
): Promise<ShareActionResult> {
  const message = formatInvoiceSummaryMessage(invoice, profile);
  const uri = buildSmsUri(invoice.client_phone, message, getSmsPlatform());
  return openUriOrCopyMessage(uri, message, 'SMS');
}

export async function sendInvoiceViaWhatsApp(
  invoice: Invoice,
  profile: BusinessProfile
): Promise<ShareActionResult> {
  const message = formatInvoiceSummaryMessage(invoice, profile);
  const uri = buildWhatsAppUri(invoice.client_phone, message);
  return openUriOrCopyMessage(uri, message, 'WhatsApp');
}

export async function sendPaymentReminder(
  invoice: Invoice,
  profile: BusinessProfile,
  channel: RecoveryChannel
): Promise<ShareActionResult> {
  const shopName = profile.trade_name?.trim() || profile.owner_name?.trim() || 'our shop';
  const clientGreeting = invoice.client_name?.trim()
    ? `Hi ${invoice.client_name.trim()},`
    : 'Hi there,';
  const totalFormatted = formatCents(invoice.total_cents);
  const overdue = isInvoiceOverdue(invoice);
  const dueLine = overdue
    ? `is past due (was due ${invoice.due_date}).`
    : invoice.due_date
      ? `is due on ${invoice.due_date}.`
      : 'is ready for payment.';
  const paymentLink = profile.payment_link_url?.trim();
  const payLine = paymentLink ? `You can pay easily here: ${paymentLink}` : '';

  const message = [
    `${clientGreeting} friendly reminder from ${shopName} that invoice ${invoice.invoice_number} for ${totalFormatted} ${dueLine}`,
    payLine,
    'Let me know if you have any questions — thanks!',
  ]
    .filter(Boolean)
    .join(' ');

  const uri =
    channel === 'whatsapp'
      ? buildWhatsAppUri(invoice.client_phone, message)
      : buildSmsUri(invoice.client_phone, message, getSmsPlatform());

  return openUriOrCopyMessage(uri, message, channel === 'whatsapp' ? 'WhatsApp' : 'SMS');
}

export async function sendMissedCallReply(
  template: LeadTemplate,
  profile: BusinessProfile,
  channel: RecoveryChannel,
  phone = '',
  eta?: string
): Promise<ShareActionResult & { message: string }> {
  const message = renderLeadTemplate(template.body_template, profile, eta);
  const uri =
    channel === 'whatsapp'
      ? buildWhatsAppUri(phone, message)
      : buildSmsUri(phone, message, getSmsPlatform());

  const result = await openUriOrCopyMessage(
    uri,
    message,
    channel === 'whatsapp' ? 'WhatsApp' : 'SMS'
  );
  return { ...result, message };
}
