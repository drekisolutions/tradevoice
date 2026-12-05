import 'react-native-url-polyfill/auto';
import { classifyInvoiceWriteError, type CloudInvoiceWriteResult } from './invoiceLimit';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type Session, type SupabaseClient, type User } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import type {
  BusinessProfile,
  Invoice,
  LeadLogStatus,
  LeadRecoveryLog,
  LeadTemplate,
  LineItem,
  ParsedVoiceInvoice,
  ParseSource,
  PlanSource,
  PlanTier,
  RecoveryChannel,
  TradeCategory,
  UserProfile,
} from './types';

const SUPABASE_URL = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim();
const SUPABASE_ANON_KEY = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();

const EDGE_PARSE_TIMEOUT_MS = 5000;

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: Platform.OS === 'web' ? undefined : AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: Platform.OS === 'web',
      },
    });
  }
  return cachedClient;
}

export const supabase: SupabaseClient | null = getSupabaseClient();

export interface AuthActionResult {
  user: User | null;
  session: Session | null;
  error: string | null;
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<AuthActionResult> {
  const client = getSupabaseClient();
  if (!client) {
    return { user: null, session: null, error: 'Cloud sync is not configured.' };
  }
  try {
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      return { user: null, session: null, error: error.message };
    }
    return {
      user: data.user ?? null,
      session: data.session ?? null,
      error: null,
    };
  } catch (err) {
    return {
      user: null,
      session: null,
      error: err instanceof Error ? err.message : 'Unable to sign in.',
    };
  }
}

export async function signUpWithEmail(
  email: string,
  password: string
): Promise<AuthActionResult> {
  const client = getSupabaseClient();
  if (!client) {
    return { user: null, session: null, error: 'Cloud sync is not configured.' };
  }
  try {
    const { data, error } = await client.auth.signUp({
      email: email.trim(),
      password,
    });
    if (error) {
      return { user: null, session: null, error: error.message };
    }
    return {
      user: data.user ?? null,
      session: data.session ?? null,
      error: null,
    };
  } catch (err) {
    return {
      user: null,
      session: null,
      error: err instanceof Error ? err.message : 'Unable to create account.',
    };
  }
}

export async function signOut(): Promise<{ error: string | null }> {
  const client = getSupabaseClient();
  if (!client) {
    return { error: null };
  }
  try {
    const { error } = await client.auth.signOut();
    return { error: error ? error.message : null };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Unable to sign out.' };
  }
}

export async function getCurrentSession(): Promise<Session | null> {
  const read = await readAuthSession();
  return read.status === 'signed_in' ? read.session : null;
}

export type AuthSessionRead =
  | { status: 'signed_in'; session: Session }
  | { status: 'signed_out' }
  | { status: 'unavailable' };

/**
 * Distinguishes a confirmed sign-out from a failed session read.
 * A network error must not be treated as sign-out, or an offline
 * launch would wipe a plan we cannot yet re-check.
 */
export async function readAuthSession(): Promise<AuthSessionRead> {
  const client = getSupabaseClient();
  if (!client) {
    return { status: 'unavailable' };
  }
  try {
    const { data, error } = await client.auth.getSession();
    if (error) return { status: 'unavailable' };
    if (!data.session?.user) return { status: 'signed_out' };
    return { status: 'signed_in', session: data.session };
  } catch {
    return { status: 'unavailable' };
  }
}

function normalizePlanSource(raw: unknown): PlanSource | null {
  if (raw === 'revenuecat' || raw === 'tester_grant' || raw === 'admin') {
    return raw;
  }
  return null;
}

export interface CloudStatePayload {
  profile: UserProfile | null;
  businessProfile: BusinessProfile | null;
  invoices: Invoice[];
  leadTemplates: LeadTemplate[];
  leadRecoveryLogs: LeadRecoveryLog[];
}

function normalizeTradeCategory(raw: unknown): TradeCategory {
  const valid: TradeCategory[] = [
    'plumber',
    'electrician',
    'hvac',
    'handyman',
    'mechanic',
    'landscaper',
    'general',
  ];
  return typeof raw === 'string' && valid.includes(raw as TradeCategory)
    ? (raw as TradeCategory)
    : 'general';
}

function normalizeLineItems(raw: unknown): LineItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id ? item.id : `item-${idx + 1}`,
      description: typeof item.description === 'string' ? item.description : 'Service Item',
      category:
        item.category === 'labor' || item.category === 'parts' || item.category === 'fee'
          ? item.category
          : 'parts',
      quantity: Number.isFinite(Number(item.quantity)) && Number(item.quantity) > 0
        ? Number(item.quantity)
        : 1,
      unit_price_cents:
        Number.isFinite(Number(item.unit_price_cents)) && Number(item.unit_price_cents) >= 0
          ? Math.round(Number(item.unit_price_cents))
          : 0,
    }));
}

function normalizeParseSource(raw: unknown): ParseSource {
  const valid: ParseSource[] = ['local-regex', 'offline_regex', 'ai_edge', 'manual', 'sample'];
  return typeof raw === 'string' && valid.includes(raw as ParseSource)
    ? (raw as ParseSource)
    : 'local-regex';
}

function normalizeChannel(raw: unknown): RecoveryChannel {
  return raw === 'whatsapp' ? 'whatsapp' : 'sms';
}

function normalizeLeadStatus(raw: unknown): LeadLogStatus {
  if (raw === 'booked' || raw === 'archived') return raw;
  return 'sent';
}

export async function fetchCloudState(userId: string): Promise<CloudStatePayload | null> {
  const client = getSupabaseClient();
  if (!client || !userId) return null;

  try {
    const [profileRes, bizRes, invRes, tplRes, logRes] = await Promise.all([
      client.from('profiles').select('*').eq('id', userId).maybeSingle(),
      client.from('business_profiles').select('*').eq('user_id', userId).maybeSingle(),
      client
        .from('invoices')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
      client
        .from('lead_templates')
        .select('*')
        .eq('user_id', userId)
        .order('sort_order', { ascending: true }),
      client
        .from('lead_recovery_logs')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
    ]);

    if (profileRes.error && bizRes.error && invRes.error) {
      return null;
    }

    const rawProfile = profileRes.data as Record<string, unknown> | null;
    const profile: UserProfile | null = rawProfile
      ? {
          id: String(rawProfile.id),
          plan: (rawProfile.plan === 'premium' ? 'premium' : 'free') as PlanTier,
          invoices_created_count: Math.max(0, Number(rawProfile.invoices_created_count ?? 0)),
          plan_expires_at:
            typeof rawProfile.plan_expires_at === 'string' && rawProfile.plan_expires_at
              ? rawProfile.plan_expires_at
              : null,
          plan_source: normalizePlanSource(rawProfile.plan_source),
          created_at: String(rawProfile.created_at ?? new Date().toISOString()),
          updated_at: String(rawProfile.updated_at ?? new Date().toISOString()),
        }
      : null;

    const rawBiz = bizRes.data as Record<string, unknown> | null;
    const businessProfile: BusinessProfile | null = rawBiz
      ? {
          id: String(rawBiz.id),
          user_id: String(rawBiz.user_id),
          trade_name: String(rawBiz.trade_name ?? ''),
          owner_name: String(rawBiz.owner_name ?? ''),
          phone: String(rawBiz.phone ?? ''),
          email: String(rawBiz.email ?? ''),
          trade_category: normalizeTradeCategory(rawBiz.trade_category),
          tax_rate_percent: Math.max(0, Math.min(25, Number(rawBiz.tax_rate_percent ?? 0))),
          invoice_prefix: String(rawBiz.invoice_prefix ?? '2026'),
          next_invoice_number: Math.max(1, Math.floor(Number(rawBiz.next_invoice_number ?? 1))),
          payment_link_url: String(rawBiz.payment_link_url ?? ''),
          invoices_created_count: profile?.invoices_created_count,
          created_at: String(rawBiz.created_at ?? new Date().toISOString()),
          updated_at: String(rawBiz.updated_at ?? new Date().toISOString()),
        }
      : null;

    const invoices: Invoice[] = Array.isArray(invRes.data)
      ? invRes.data.map((row: Record<string, unknown>) => ({
          id: String(row.id),
          user_id: String(row.user_id),
          invoice_number: String(row.invoice_number ?? '#2026-001'),
          status:
            row.status === 'sent' || row.status === 'paid' ? row.status : 'draft',
          client_name: String(row.client_name ?? ''),
          client_phone: String(row.client_phone ?? ''),
          client_email: typeof row.client_email === 'string' ? row.client_email : null,
          job_summary: String(row.job_summary ?? ''),
          line_items: normalizeLineItems(row.line_items),
          subtotal_cents: Math.max(0, Math.round(Number(row.subtotal_cents ?? 0))),
          tax_rate_percent: Math.max(0, Math.min(25, Number(row.tax_rate_percent ?? 0))),
          tax_cents: Math.max(0, Math.round(Number(row.tax_cents ?? 0))),
          total_cents: Math.max(0, Math.round(Number(row.total_cents ?? 0))),
          due_date: String(row.due_date ?? '').slice(0, 10),
          sent_at: typeof row.sent_at === 'string' ? row.sent_at : null,
          paid_at: typeof row.paid_at === 'string' ? row.paid_at : null,
          parse_source: normalizeParseSource(row.parse_source),
          created_at: String(row.created_at ?? new Date().toISOString()),
          updated_at: String(row.updated_at ?? new Date().toISOString()),
        }))
      : [];

    const leadTemplates: LeadTemplate[] = Array.isArray(tplRes.data)
      ? tplRes.data.map((row: Record<string, unknown>) => ({
          id: String(row.id),
          user_id: String(row.user_id),
          title: String(row.title ?? ''),
          body_template: String(row.body_template ?? ''),
          channel_preference: normalizeChannel(row.channel_preference),
          is_default: Boolean(row.is_default),
          sort_order: Number(row.sort_order ?? 0),
          created_at: String(row.created_at ?? new Date().toISOString()),
          updated_at: String(row.updated_at ?? new Date().toISOString()),
        }))
      : [];

    const leadRecoveryLogs: LeadRecoveryLog[] = Array.isArray(logRes.data)
      ? logRes.data.map((row: Record<string, unknown>) => ({
          id: String(row.id),
          user_id: String(row.user_id),
          template_id: typeof row.template_id === 'string' ? row.template_id : null,
          template_title: String(row.template_title ?? ''),
          prospect_name: String(row.prospect_name ?? ''),
          prospect_phone: String(row.prospect_phone ?? ''),
          channel: normalizeChannel(row.channel),
          message_sent: String(row.message_sent ?? ''),
          status: normalizeLeadStatus(row.status),
          created_at: String(row.created_at ?? new Date().toISOString()),
        }))
      : [];

    return {
      profile,
      businessProfile,
      invoices,
      leadTemplates,
      leadRecoveryLogs,
    };
  } catch {
    return null;
  }
}

export async function upsertCloudProfile(
  userId: string,
  profile: BusinessProfile
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || !userId) return false;

  try {
    const { error } = await client.from('business_profiles').upsert(
      {
        id: profile.id,
        user_id: userId,
        trade_name: profile.trade_name,
        owner_name: profile.owner_name,
        phone: profile.phone,
        email: profile.email,
        trade_category: profile.trade_category,
        tax_rate_percent: Math.max(0, Math.min(25, profile.tax_rate_percent)),
        invoice_prefix: profile.invoice_prefix || '2026',
        next_invoice_number: Math.max(1, Math.floor(profile.next_invoice_number || 1)),
        payment_link_url: profile.payment_link_url,
      },
      { onConflict: 'user_id' }
    );

    if (typeof profile.invoices_created_count === 'number') {
      await client
        .from('profiles')
        .update({
          invoices_created_count: Math.max(0, Math.floor(profile.invoices_created_count)),
        })
        .eq('id', userId);
    }

    return !error;
  } catch {
    return false;
  }
}

export async function syncCloudInvoicesCreatedCount(
  userId: string,
  count: number
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || !userId) return false;

  try {
    const { error } = await client
      .from('profiles')
      .update({ invoices_created_count: Math.max(0, Math.floor(count)) })
      .eq('id', userId);
    return !error;
  } catch {
    return false;
  }
}

export async function upsertCloudInvoice(userId: string, invoice: Invoice): Promise<boolean> {
  return (await upsertCloudInvoiceResult(userId, invoice)) === 'ok';
}

/** Like upsertCloudInvoice, but tells a server free-limit block apart from other failures. */
export async function upsertCloudInvoiceResult(
  userId: string,
  invoice: Invoice
): Promise<CloudInvoiceWriteResult> {
  const client = getSupabaseClient();
  if (!client || !userId) return 'error';

  try {
    const { error } = await client.from('invoices').upsert(
      {
        id: invoice.id,
        user_id: userId,
        invoice_number: invoice.invoice_number,
        status: invoice.status,
        client_name: invoice.client_name,
        client_phone: invoice.client_phone,
        client_email: invoice.client_email ?? null,
        job_summary: invoice.job_summary,
        line_items: invoice.line_items,
        subtotal_cents: Math.max(0, Math.round(invoice.subtotal_cents)),
        tax_rate_percent: Math.max(0, Math.min(25, invoice.tax_rate_percent)),
        tax_cents: Math.max(0, Math.round(invoice.tax_cents)),
        total_cents: Math.max(0, Math.round(invoice.total_cents)),
        due_date: invoice.due_date,
        sent_at: invoice.sent_at ?? null,
        paid_at: invoice.paid_at ?? null,
        parse_source: invoice.parse_source,
      },
      { onConflict: 'id' }
    );
    return classifyInvoiceWriteError(error);
  } catch {
    return 'error';
  }
}

export async function deleteCloudInvoice(userId: string, invoiceId: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || !userId || !invoiceId) return false;

  try {
    const { error } = await client
      .from('invoices')
      .delete()
      .eq('id', invoiceId)
      .eq('user_id', userId);
    return !error;
  } catch {
    return false;
  }
}

export async function upsertCloudLeadTemplate(
  userId: string,
  tpl: LeadTemplate
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || !userId) return false;

  try {
    const { error } = await client.from('lead_templates').upsert(
      {
        id: tpl.id,
        user_id: userId,
        title: tpl.title,
        body_template: tpl.body_template,
        channel_preference: tpl.channel_preference,
        is_default: tpl.is_default,
        sort_order: tpl.sort_order,
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function deleteCloudLeadTemplate(userId: string, id: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || !userId || !id) return false;

  try {
    const { error } = await client
      .from('lead_templates')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);
    return !error;
  } catch {
    return false;
  }
}

export async function insertCloudLeadLog(
  userId: string,
  log: LeadRecoveryLog
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || !userId) return false;

  try {
    const { error } = await client.from('lead_recovery_logs').upsert(
      {
        id: log.id,
        user_id: userId,
        template_id: log.template_id ?? null,
        template_title: log.template_title,
        prospect_name: log.prospect_name,
        prospect_phone: log.prospect_phone,
        channel: log.channel,
        message_sent: log.message_sent,
        status: log.status,
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function updateCloudLeadLogStatus(
  userId: string,
  logId: string,
  status: LeadLogStatus
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || !userId || !logId) return false;

  try {
    const { error } = await client
      .from('lead_recovery_logs')
      .update({ status })
      .eq('id', logId)
      .eq('user_id', userId);
    return !error;
  } catch {
    return false;
  }
}

function addDaysIso(days: number): string {
  const now = new Date();
  const utc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + days);
  return new Date(utc).toISOString().slice(0, 10);
}

/**
 * Invokes the `parse-voice-invoice` Supabase Edge Function with the user's JWT.
 * Returns `null` when unconfigured, unauthenticated, offline, or timed out so the
 * caller seamlessly falls back to `parseVoiceInvoiceLocal`.
 */
export async function invokeParseVoiceInvoice(
  transcript: string
): Promise<ParsedVoiceInvoice | null> {
  const client = getSupabaseClient();
  const trimmed = transcript.trim();
  if (!client || !trimmed) return null;

  try {
    const session = await getCurrentSession();
    const token = session?.access_token;
    if (!token) return null;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), EDGE_PARSE_TIMEOUT_MS);

    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/parse-voice-invoice`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ transcript: trimmed }),
      });

      if (!response.ok) {
        return null;
      }

      const data = (await response.json()) as Record<string, unknown>;
      const lineItems = normalizeLineItems(data.lineItems);
      if (lineItems.length === 0) {
        return null;
      }

      const dueDaysRaw = Number(data.dueDays);
      const dueDays =
        Number.isFinite(dueDaysRaw) && dueDaysRaw >= 0 && dueDaysRaw <= 365
          ? Math.round(dueDaysRaw)
          : 7;

      return {
        clientName: typeof data.clientName === 'string' ? data.clientName : '',
        clientPhone: typeof data.clientPhone === 'string' ? data.clientPhone : '',
        lineItems,
        dueDays,
        dueDate: addDaysIso(dueDays),
        notes: typeof data.notes === 'string' ? data.notes : '',
        rawTranscript: trimmed,
        confidence: data.parseSource === 'ai_edge' ? 0.94 : 0.85,
        parseSource: data.parseSource === 'ai_edge' ? 'ai_edge' : 'local-regex',
      };
    } finally {
      clearTimeout(timeoutId);
    }
  } catch {
    return null;
  }
}

export async function invokeDeleteAccount(): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Cloud account service is not configured.' };
  }

  try {
    const session = await getCurrentSession();
    const token = session?.access_token;
    if (!token) {
      return { ok: false, error: 'Please sign in before deleting your cloud account.' };
    }

    const { data, error } = await client.functions.invoke('delete-account', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (error) {
      return { ok: false, error: error.message || 'Unable to delete account.' };
    }

    const deleted = Boolean((data as { deleted?: boolean } | null)?.deleted);
    if (!deleted) {
      return { ok: false, error: 'Account deletion was not confirmed by server.' };
    }

    await client.auth.signOut().catch(() => undefined);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to delete account.',
    };
  }
}
