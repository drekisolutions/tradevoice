import AsyncStorage from '@react-native-async-storage/async-storage';
import { planOnAccountChange, resolveEffectivePlan } from '../lib/planResolution';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { calculateInvoiceTotals, formatInvoiceNumber } from '../lib/invoiceMath';
import {
  deleteCloudInvoice,
  deleteCloudLeadTemplate,
  fetchCloudState,
  insertCloudLeadLog,
  invokeParseVoiceInvoice,
  syncCloudInvoicesCreatedCount,
  updateCloudLeadLogStatus,
  upsertCloudInvoice,
  upsertCloudInvoiceResult,
  upsertCloudLeadTemplate,
  upsertCloudProfile,
} from '../lib/supabase';
import {
  FREE_INVOICE_LIMIT,
  type BusinessProfile,
  type Invoice,
  type InvoiceStatus,
  type LeadLogStatus,
  type LeadRecoveryLog,
  type LeadTemplate,
  type LineItem,
  type ParsedVoiceInvoice,
  type ParseSource,
  type PlanTier,
  type RecoveryChannel,
} from '../lib/types';
import { parseVoiceInvoiceLocal } from '../lib/voiceParser';

function createId(prefix: string): string {
  const cryptoObj = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return cryptoObj.randomUUID();
  }
  const hex = () =>
    Math.floor((1 + Math.random()) * 0x10000)
      .toString(16)
      .substring(1);
  // Valid UUID v4 shape so Postgres uuid columns accept locally generated IDs too
  return `${hex()}${hex()}-${hex()}-4${hex().slice(1)}-a${hex().slice(1)}-${hex()}${hex()}${hex()}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function defaultDueDateIso(days = 7): string {
  const now = new Date();
  const utc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + days);
  return new Date(utc).toISOString().slice(0, 10);
}

function createDefaultBusinessProfile(userId = ''): BusinessProfile {
  const ts = nowIso();
  return {
    id: createId('biz'),
    user_id: userId,
    trade_name: '',
    owner_name: '',
    phone: '',
    email: '',
    trade_category: 'general',
    tax_rate_percent: 0,
    invoice_prefix: '2026-',
    next_invoice_number: 1,
    payment_link_url: '',
    created_at: ts,
    updated_at: ts,
  };
}

function createDefaultLeadTemplates(userId = ''): LeadTemplate[] {
  const ts = nowIso();
  return [
    {
      id: '11111111-1111-4111-8111-111111111101',
      user_id: userId,
      title: 'On a Job — Text Back',
      body_template:
        'Hi, sorry I missed your call — {owner_name} with {trade_name} here. I am on a job right now and can call back in {eta}. Reply with what you need and your address!',
      channel_preference: 'sms',
      is_default: true,
      sort_order: 1,
      created_at: ts,
      updated_at: ts,
    },
    {
      id: '11111111-1111-4111-8111-111111111102',
      user_id: userId,
      title: 'Booked Today — Tomorrow Slot',
      body_template:
        'Hey! {owner_name} at {trade_name} here. Saw your call while wrapping up today’s route. I have openings tomorrow — reply with your issue & zip code and I will lock you in.',
      channel_preference: 'sms',
      is_default: true,
      sort_order: 2,
      created_at: ts,
      updated_at: ts,
    },
    {
      id: '11111111-1111-4111-8111-111111111103',
      user_id: userId,
      title: 'Send Job Photos for Fast Quote',
      body_template:
        'Thanks for calling {trade_name}! This is {owner_name}. Text back 1–2 quick photos of the issue and I can give you a rough estimate and ETA right away.',
      channel_preference: 'whatsapp',
      is_default: true,
      sort_order: 3,
      created_at: ts,
      updated_at: ts,
    },
  ];
}

export interface CreateInvoiceInput {
  client_name: string;
  client_phone: string;
  client_email?: string | null;
  job_summary: string;
  line_items: LineItem[];
  tax_rate_percent?: number;
  due_date?: string;
  status?: InvoiceStatus;
  parse_source?: ParseSource;
}

export interface CreateInvoiceResult {
  ok: boolean;
  invoice?: Invoice;
  paywallRequired?: boolean;
  error?: string;
}

export interface SaveLeadTemplateInput {
  id?: string;
  title: string;
  body_template: string;
  channel_preference: RecoveryChannel;
  is_default?: boolean;
  sort_order?: number;
}

export interface LogLeadRecoveryInput {
  template_id?: string | null;
  template_title: string;
  prospect_name: string;
  prospect_phone: string;
  channel: RecoveryChannel;
  message_sent: string;
  status?: LeadLogStatus;
}

export interface TradeVoiceState {
  hasCompletedOnboarding: boolean;
  plan: PlanTier;
  userId: string | null;
  userEmail: string | null;
  invoicesCreatedCount: number;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  businessProfile: BusinessProfile;
  invoices: Invoice[];
  leadTemplates: LeadTemplate[];
  leadRecoveryLogs: LeadRecoveryLog[];

  completeOnboarding: () => void;
  setPlan: (plan: PlanTier) => void;
  setAuthUser: (userId: string | null, email?: string | null) => void;
  updateBusinessProfile: (patch: Partial<BusinessProfile>) => void;
  createInvoice: (input: CreateInvoiceInput) => CreateInvoiceResult;
  updateInvoice: (
    invoiceId: string,
    patch: Partial<
      Pick<
        Invoice,
        | 'client_name'
        | 'client_phone'
        | 'client_email'
        | 'job_summary'
        | 'line_items'
        | 'tax_rate_percent'
        | 'due_date'
        | 'status'
      >
    >
  ) => Invoice | null;
  deleteInvoice: (invoiceId: string) => void;
  setInvoiceStatus: (invoiceId: string, status: InvoiceStatus) => void;
  parseVoiceTranscript: (transcript: string) => Promise<ParsedVoiceInvoice>;
  saveLeadTemplate: (input: SaveLeadTemplateInput) => LeadTemplate;
  deleteLeadTemplate: (id: string) => void;
  logLeadRecovery: (input: LogLeadRecoveryInput) => LeadRecoveryLog;
  updateLeadLogStatus: (logId: string, status: LeadLogStatus) => void;
  hydrateFromCloud: (
    userId?: string,
    options?: { hasActiveRevenueCat?: boolean }
  ) => Promise<boolean>;
  resetAllLocalData: () => void;
}

export const useTradeVoiceStore = create<TradeVoiceState>()(
  persist(
    (set, get) => ({
      hasCompletedOnboarding: false,
      plan: 'free',
      userId: null,
      userEmail: null,
      invoicesCreatedCount: 0,
      isSyncing: false,
      lastSyncedAt: null,
      businessProfile: createDefaultBusinessProfile(),
      invoices: [],
      leadTemplates: createDefaultLeadTemplates(),
      leadRecoveryLogs: [],

      completeOnboarding: () => {
        set({ hasCompletedOnboarding: true });
      },

      setPlan: (plan) => {
        set({ plan });
      },

      setAuthUser: (userId, email = null) => {
        set((state) => ({
          userId,
          userEmail: email,
          plan: planOnAccountChange({
            previousUserId: state.userId,
            nextUserId: userId,
            previousPlan: state.plan,
          }),
          businessProfile: {
            ...state.businessProfile,
            user_id: userId ?? '',
            email: state.businessProfile.email || email || '',
          },
        }));
      },

      updateBusinessProfile: (patch) => {
        const ts = nowIso();
        const nextProfile: BusinessProfile = {
          ...get().businessProfile,
          ...patch,
          updated_at: ts,
        };
        set({ businessProfile: nextProfile });

        const { userId, invoicesCreatedCount } = get();
        if (userId) {
          void upsertCloudProfile(userId, {
            ...nextProfile,
            invoices_created_count: invoicesCreatedCount,
          });
        }
      },

      createInvoice: (input) => {
        const state = get();
        if (state.plan !== 'premium' && state.invoicesCreatedCount >= FREE_INVOICE_LIMIT) {
          return {
            ok: false,
            paywallRequired: true,
            error: `Free limit of ${FREE_INVOICE_LIMIT} invoices reached.`,
          };
        }

        const ts = nowIso();
        const seq = Math.max(1, Math.floor(state.businessProfile.next_invoice_number || 1));
        const cleanPrefix = state.businessProfile.invoice_prefix.replace(/-+$/, '') || '2026';
        const invoiceNumber = formatInvoiceNumber(cleanPrefix, seq);

        const taxRate =
          typeof input.tax_rate_percent === 'number'
            ? Math.max(0, Math.min(25, input.tax_rate_percent))
            : state.businessProfile.tax_rate_percent;

        const totals = calculateInvoiceTotals(input.line_items, taxRate);
        const status: InvoiceStatus = input.status ?? 'draft';

        const invoice: Invoice = {
          id: createId('inv'),
          user_id: state.userId ?? '',
          invoice_number: invoiceNumber,
          status,
          client_name: input.client_name.trim(),
          client_phone: input.client_phone.trim(),
          client_email: input.client_email?.trim() || null,
          job_summary: input.job_summary.trim(),
          line_items: input.line_items,
          subtotal_cents: totals.subtotalCents,
          tax_rate_percent: taxRate,
          tax_cents: totals.taxCents,
          total_cents: totals.totalCents,
          due_date: input.due_date || defaultDueDateIso(7),
          sent_at: status === 'sent' || status === 'paid' ? ts : null,
          paid_at: status === 'paid' ? ts : null,
          parse_source: input.parse_source ?? 'manual',
          created_at: ts,
          updated_at: ts,
        };

        const nextInvoicesCreatedCount = state.invoicesCreatedCount + 1;
        const nextBusinessProfile: BusinessProfile = {
          ...state.businessProfile,
          next_invoice_number: seq + 1,
          updated_at: ts,
        };

        set({
          invoices: [invoice, ...state.invoices],
          invoicesCreatedCount: nextInvoicesCreatedCount,
          businessProfile: nextBusinessProfile,
        });

        if (state.userId) {
          void upsertCloudInvoiceResult(state.userId, invoice).then((result) => {
            if (result !== 'free_limit') return;
            // The server refused a new invoice past the free limit. Keep the
            // local copy (the user typed it), but raise the local count so the
            // next create opens the paywall. The plan itself is corrected by
            // hydrateFromCloud, not here, so a purchase still in flight is not
            // undone.
            set((s) => ({
              invoicesCreatedCount: Math.max(s.invoicesCreatedCount, FREE_INVOICE_LIMIT),
            }));
          });
          void upsertCloudProfile(state.userId, {
            ...nextBusinessProfile,
            invoices_created_count: nextInvoicesCreatedCount,
          });
          void syncCloudInvoicesCreatedCount(state.userId, nextInvoicesCreatedCount);
        }

        return { ok: true, invoice };
      },

      updateInvoice: (invoiceId, patch) => {
        const state = get();
        const existing = state.invoices.find((inv) => inv.id === invoiceId);
        if (!existing) return null;

        const ts = nowIso();
        const lineItems = patch.line_items ?? existing.line_items;
        const taxRate =
          typeof patch.tax_rate_percent === 'number'
            ? Math.max(0, Math.min(25, patch.tax_rate_percent))
            : existing.tax_rate_percent;

        const totals = calculateInvoiceTotals(lineItems, taxRate);
        const nextStatus = patch.status ?? existing.status;

        const updated: Invoice = {
          ...existing,
          ...patch,
          line_items: lineItems,
          tax_rate_percent: taxRate,
          subtotal_cents: totals.subtotalCents,
          tax_cents: totals.taxCents,
          total_cents: totals.totalCents,
          sent_at:
            nextStatus === 'sent' && !existing.sent_at
              ? ts
              : nextStatus === 'paid' && !existing.sent_at
                ? ts
                : existing.sent_at,
          paid_at:
            nextStatus === 'paid'
              ? existing.paid_at ?? ts
              : nextStatus === 'draft'
                ? null
                : existing.paid_at,
          updated_at: ts,
        };

        set({
          invoices: state.invoices.map((inv) => (inv.id === invoiceId ? updated : inv)),
        });

        if (state.userId) {
          void upsertCloudInvoice(state.userId, updated);
        }

        return updated;
      },

      deleteInvoice: (invoiceId) => {
        const state = get();
        // Deleting an invoice NEVER decrements monotonic invoicesCreatedCount
        set({
          invoices: state.invoices.filter((inv) => inv.id !== invoiceId),
        });

        if (state.userId) {
          void deleteCloudInvoice(state.userId, invoiceId);
        }
      },

      setInvoiceStatus: (invoiceId, status) => {
        const state = get();
        const existing = state.invoices.find((inv) => inv.id === invoiceId);
        if (!existing) return;

        const ts = nowIso();
        const updated: Invoice = {
          ...existing,
          status,
          sent_at:
            status === 'sent' || status === 'paid' ? existing.sent_at ?? ts : null,
          paid_at: status === 'paid' ? existing.paid_at ?? ts : null,
          updated_at: ts,
        };

        set({
          invoices: state.invoices.map((inv) => (inv.id === invoiceId ? updated : inv)),
        });

        if (state.userId) {
          void upsertCloudInvoice(state.userId, updated);
        }
      },

      parseVoiceTranscript: async (transcript) => {
        const { userId } = get();
        if (userId) {
          const cloudParsed = await invokeParseVoiceInvoice(transcript);
          if (cloudParsed && cloudParsed.lineItems.length > 0) {
            return cloudParsed;
          }
        }
        return parseVoiceInvoiceLocal(transcript);
      },

      saveLeadTemplate: (input) => {
        const state = get();
        const ts = nowIso();
        const existing = input.id
          ? state.leadTemplates.find((tpl) => tpl.id === input.id)
          : undefined;

        const saved: LeadTemplate = existing
          ? {
              ...existing,
              title: input.title.trim(),
              body_template: input.body_template.trim(),
              channel_preference: input.channel_preference,
              is_default: input.is_default ?? existing.is_default,
              sort_order: input.sort_order ?? existing.sort_order,
              updated_at: ts,
            }
          : {
              id: createId('tpl'),
              user_id: state.userId ?? '',
              title: input.title.trim(),
              body_template: input.body_template.trim(),
              channel_preference: input.channel_preference,
              is_default: input.is_default ?? false,
              sort_order: input.sort_order ?? state.leadTemplates.length + 1,
              created_at: ts,
              updated_at: ts,
            };

        const nextTemplates = existing
          ? state.leadTemplates.map((tpl) => (tpl.id === saved.id ? saved : tpl))
          : [...state.leadTemplates, saved];

        set({ leadTemplates: nextTemplates });

        if (state.userId) {
          void upsertCloudLeadTemplate(state.userId, saved);
        }

        return saved;
      },

      deleteLeadTemplate: (id) => {
        const state = get();
        set({
          leadTemplates: state.leadTemplates.filter((tpl) => tpl.id !== id),
        });

        if (state.userId) {
          void deleteCloudLeadTemplate(state.userId, id);
        }
      },

      logLeadRecovery: (input) => {
        const state = get();
        const ts = nowIso();
        const entry: LeadRecoveryLog = {
          id: createId('lead'),
          user_id: state.userId ?? '',
          template_id: input.template_id ?? null,
          template_title: input.template_title,
          prospect_name: input.prospect_name.trim(),
          prospect_phone: input.prospect_phone.trim(),
          channel: input.channel,
          message_sent: input.message_sent,
          status: input.status ?? 'sent',
          created_at: ts,
        };

        set({
          leadRecoveryLogs: [entry, ...state.leadRecoveryLogs],
        });

        if (state.userId) {
          void insertCloudLeadLog(state.userId, entry);
        }

        return entry;
      },

      updateLeadLogStatus: (logId, status) => {
        const state = get();
        set({
          leadRecoveryLogs: state.leadRecoveryLogs.map((log) =>
            log.id === logId ? { ...log, status } : log
          ),
        });

        if (state.userId) {
          void updateCloudLeadLogStatus(state.userId, logId, status);
        }
      },

      hydrateFromCloud: async (explicitUserId, options) => {
        const targetUserId = explicitUserId ?? get().userId;
        if (!targetUserId) return false;

        set({ isSyncing: true });
        try {
          const cloud = await fetchCloudState(targetUserId);
          if (!cloud) {
            set({ isSyncing: false });
            return false;
          }

          const state = get();

          // Cloud plan wins. A past plan_expires_at is already free, even
          // if the expiry job has not flipped the row yet. RevenueCat is
          // the only local signal allowed to keep Pro.
          const mergedPlan: PlanTier = resolveEffectivePlan({
            cloudPlan: cloud.profile?.plan === 'premium' ? 'premium' : 'free',
            planExpiresAt: cloud.profile?.plan_expires_at ?? null,
            hasActiveRevenueCat: options?.hasActiveRevenueCat === true,
          });

          // Merge invoices by ID preferring newest updated_at
          const invoiceMap = new Map<string, Invoice>();
          for (const inv of cloud.invoices) {
            invoiceMap.set(inv.id, inv);
          }
          const localOnlyInvoices: Invoice[] = [];
          for (const localInv of state.invoices) {
            const cloudInv = invoiceMap.get(localInv.id);
            if (!cloudInv) {
              const adopted = { ...localInv, user_id: targetUserId };
              invoiceMap.set(localInv.id, adopted);
              localOnlyInvoices.push(adopted);
            } else if (localInv.updated_at > cloudInv.updated_at) {
              invoiceMap.set(localInv.id, { ...localInv, user_id: targetUserId });
            }
          }

          const mergedInvoices = Array.from(invoiceMap.values()).sort((a, b) =>
            b.created_at.localeCompare(a.created_at)
          );

          const mergedCount = Math.max(
            state.invoicesCreatedCount,
            cloud.profile?.invoices_created_count ?? 0,
            mergedInvoices.length
          );

          // Merge business profile
          let mergedBiz = state.businessProfile;
          if (cloud.businessProfile) {
            const localHasDetails = Boolean(
              state.businessProfile.trade_name || state.businessProfile.owner_name
            );
            const cloudHasDetails = Boolean(
              cloud.businessProfile.trade_name || cloud.businessProfile.owner_name
            );

            if (cloudHasDetails && (!localHasDetails || cloud.businessProfile.updated_at >= state.businessProfile.updated_at)) {
              mergedBiz = {
                ...cloud.businessProfile,
                next_invoice_number: Math.max(
                  cloud.businessProfile.next_invoice_number,
                  state.businessProfile.next_invoice_number
                ),
              };
            } else {
              mergedBiz = {
                ...state.businessProfile,
                id: cloud.businessProfile.id,
                user_id: targetUserId,
                next_invoice_number: Math.max(
                  cloud.businessProfile.next_invoice_number,
                  state.businessProfile.next_invoice_number
                ),
              };
            }
          } else {
            mergedBiz = { ...state.businessProfile, user_id: targetUserId };
          }

          // Merge lead templates
          const mergedTemplates =
            cloud.leadTemplates.length > 0
              ? cloud.leadTemplates
              : state.leadTemplates.map((tpl) => ({ ...tpl, user_id: targetUserId }));

          // Merge lead recovery logs
          const logMap = new Map<string, LeadRecoveryLog>();
          for (const log of cloud.leadRecoveryLogs) {
            logMap.set(log.id, log);
          }
          for (const localLog of state.leadRecoveryLogs) {
            if (!logMap.has(localLog.id)) {
              logMap.set(localLog.id, { ...localLog, user_id: targetUserId });
            }
          }
          const mergedLogs = Array.from(logMap.values()).sort((a, b) =>
            b.created_at.localeCompare(a.created_at)
          );

          set({
            userId: targetUserId,
            plan: mergedPlan,
            invoicesCreatedCount: mergedCount,
            businessProfile: mergedBiz,
            invoices: mergedInvoices,
            leadTemplates: mergedTemplates,
            leadRecoveryLogs: mergedLogs,
            isSyncing: false,
            lastSyncedAt: nowIso(),
          });

          // Push any local-only records created offline up to cloud
          for (const localInv of localOnlyInvoices) {
            void upsertCloudInvoice(targetUserId, localInv);
          }
          if (mergedCount > (cloud.profile?.invoices_created_count ?? 0)) {
            void syncCloudInvoicesCreatedCount(targetUserId, mergedCount);
          }

          return true;
        } catch {
          set({ isSyncing: false });
          return false;
        }
      },

      resetAllLocalData: () => {
        set({
          hasCompletedOnboarding: false,
          plan: 'free',
          userId: null,
          userEmail: null,
          invoicesCreatedCount: 0,
          isSyncing: false,
          lastSyncedAt: null,
          businessProfile: createDefaultBusinessProfile(),
          invoices: [],
          leadTemplates: createDefaultLeadTemplates(),
          leadRecoveryLogs: [],
        });
      },
    }),
    {
      name: 'tradevoice-store-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        hasCompletedOnboarding: state.hasCompletedOnboarding,
        plan: state.plan,
        userId: state.userId,
        userEmail: state.userEmail,
        invoicesCreatedCount: state.invoicesCreatedCount,
        lastSyncedAt: state.lastSyncedAt,
        businessProfile: state.businessProfile,
        invoices: state.invoices,
        leadTemplates: state.leadTemplates,
        leadRecoveryLogs: state.leadRecoveryLogs,
      }),
    }
  )
);
