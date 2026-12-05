/**
 * Server free-invoice cap helpers.
 *
 * The database trigger `enforce_free_invoice_cap` (migration 20261205000005)
 * raises P0001 / "WV_FREE_LIMIT" when a non-Pro account inserts a new invoice
 * past the limit. These helpers classify that error and mirror the rule so it
 * can be unit tested without a database.
 */

export const SERVER_FREE_LIMIT_MESSAGE = 'WV_FREE_LIMIT';

export type CloudInvoiceWriteResult = 'ok' | 'free_limit' | 'error';

type PostgrestLikeError = { code?: string | null; message?: string | null } | null | undefined;

export function classifyInvoiceWriteError(error: PostgrestLikeError): CloudInvoiceWriteResult {
  if (!error) return 'ok';
  if (error.code === 'P0001' && (error.message ?? '').includes(SERVER_FREE_LIMIT_MESSAGE)) {
    return 'free_limit';
  }
  return 'error';
}

export type ServerCapInput = {
  plan: string | null | undefined;
  planExpiresAt: string | null | undefined;
  usedCount: number;
  limit: number;
  invoiceAlreadyExists: boolean;
  now?: Date;
};

/** Same decision as the SQL trigger. Exported for tests only. */
export function serverAllowsInvoiceInsert(input: ServerCapInput): boolean {
  if (input.invoiceAlreadyExists) return true;
  const now = input.now ?? new Date();
  const expires = input.planExpiresAt ? Date.parse(input.planExpiresAt) : NaN;
  const isPro =
    input.plan === 'premium' && (!input.planExpiresAt || (!Number.isNaN(expires) && expires > now.getTime()));
  if (isPro) return true;
  return input.usedCount < input.limit;
}
