import { AppState, Platform } from 'react-native';

import type { InvoiceStatus } from './types';
import { confirmAction } from './confirm';

/**
 * Invoices are marked "Sent" only when the user says they sent them.
 *
 * Opening the SMS or WhatsApp composer does not mean the message went out:
 * the user can cancel it. A clipboard fallback means nothing was sent yet.
 */

export type SendAttempt = { ok: boolean; fallbackCopied?: boolean };

/** Whether to ask "Did you send it?" after a send attempt. */
export function shouldAskIfSent(attempt: SendAttempt, currentStatus: InvoiceStatus): boolean {
  return attempt.ok && !attempt.fallbackCopied && currentStatus === 'draft';
}

/** Status to set after the user answers. null = leave it as is. */
export function statusAfterSendAnswer(
  currentStatus: InvoiceStatus,
  userSaidSent: boolean
): InvoiceStatus | null {
  if (!userSaidSent) return null;
  return currentStatus === 'draft' ? 'sent' : null;
}

const NEVER_LEFT_MS = 1500;
const MAX_WAIT_MS = 30 * 60 * 1000;

/**
 * Resolves when the user comes back to the app after the composer opened.
 * If the app never loses focus within 1.5s (composer didn't open, or opened
 * inside the app), resolves then.
 */
export function waitForReturnToApp(): Promise<void> {
  return new Promise((resolve) => {
    let left = false;
    let done = false;
    const cleanups: Array<() => void> = [];
    const finish = () => {
      if (done) return;
      done = true;
      cleanups.forEach((fn) => fn());
      resolve();
    };
    const onLeave = () => {
      left = true;
    };
    const onReturn = () => {
      if (left) finish();
    };

    const neverLeft = setTimeout(() => {
      if (!left) finish();
    }, NEVER_LEFT_MS);
    const maxWait = setTimeout(finish, MAX_WAIT_MS);
    cleanups.push(() => clearTimeout(neverLeft), () => clearTimeout(maxWait));

    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || typeof document === 'undefined') {
        finish();
        return;
      }
      const onVisibility = () => (document.visibilityState === 'hidden' ? onLeave() : onReturn());
      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('blur', onLeave);
      window.addEventListener('focus', onReturn);
      cleanups.push(() => {
        document.removeEventListener('visibilitychange', onVisibility);
        window.removeEventListener('blur', onLeave);
        window.removeEventListener('focus', onReturn);
      });
      return;
    }

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') onReturn();
      else onLeave();
    });
    cleanups.push(() => sub.remove());
  });
}

/**
 * After a send attempt: wait for the user to come back, ask if they sent it,
 * and return the status to set (or null).
 */
export async function confirmSentAfterCompose(
  invoiceNumber: string,
  attempt: SendAttempt,
  currentStatus: InvoiceStatus
): Promise<InvoiceStatus | null> {
  if (!shouldAskIfSent(attempt, currentStatus)) return null;
  await waitForReturnToApp();
  const sent = await confirmAction(
    'Did you send it?',
    Platform.OS === 'web'
      ? `Mark invoice ${invoiceNumber} as sent? OK = sent, Cancel = not yet.`
      : `Mark invoice ${invoiceNumber} as sent?`,
    'Yes, sent',
    false,
    'Not yet'
  );
  return statusAfterSendAnswer(currentStatus, sent);
}
