import AsyncStorage from '@react-native-async-storage/async-storage';

export type BetaPlatform = 'android' | 'ios' | 'both';

export type BetaTrade =
  | 'plumbing'
  | 'electrical'
  | 'hvac'
  | 'roofing_exteriors'
  | 'handyman'
  | 'mechanic'
  | 'landscaping'
  | 'general';

export type BetaRigCount = 'solo' | '2_to_5' | '6_plus';

export type FeedbackType = 'bug' | 'feature' | 'integration';

export type BugArea =
  | 'voice_mic'
  | 'invoice_pdf'
  | 'missed_call_sms'
  | 'offline_sync'
  | 'install_setup';

export type BugSeverity = 'minor' | 'slowed_down' | 'blocked_job' | 'normal';

export interface IntegrationOption {
  id: string;
  label: string;
  description: string;
  isDrekiNative?: boolean;
}

export const INTEGRATION_OPTIONS: readonly IntegrationOption[] = [
  {
    id: 'quickbooks',
    label: 'QuickBooks Online',
    description: 'Sync paid & open shop tickets to bookkeeping',
  },
  {
    id: 'square_stripe',
    label: 'Square / Stripe',
    description: 'Tap-to-pay & instant card invoice links',
  },
  {
    id: 'venmo_zelle',
    label: 'Venmo / Zelle',
    description: 'Fast homeowner & crew payment tags on PDFs',
  },
  {
    id: 'google_calendar',
    label: 'Google Calendar',
    description: 'Dispatch windows & missed-call callback slots',
  },
  {
    id: 'companycam',
    label: 'CompanyCam',
    description: 'Attach jobsite before/after photos to shop tickets',
  },
  {
    id: 'jobber_housecall',
    label: 'Jobber / Housecall CSV',
    description: 'One-click import of client lists & service history',
  },
  {
    id: 'supply_pricebooks',
    label: 'Supply House Pricebooks',
    description: 'Auto-fill common valves, breakers, & flat-rate parts',
  },
  {
    id: 'roofbid_ai',
    label: 'RoofBid AI — Scope-to-Invoice Sync',
    description: 'Calibrated roof takeoffs pushed straight to WorkVoice billing',
    isDrekiNative: true,
  },
] as const;

export const FOUNDING_CREW_CAP = 100;
export const REWARD_TARGET = 3;
export const ROOFBID_URL = 'https://roofbid.dreki-solutions.ai';
export const BETA_SESSION_STORAGE_KEY = 'workvoice_beta_session_v1';

export interface BetaTesterProfile {
  id: string;
  email: string;
  storeEmail: string;
  testerOptIn: boolean;
  firstName: string;
  shopName: string;
  phone: string;
  primaryTrade: BetaTrade;
  rigCount: BetaRigCount;
  devicePlatform: BetaPlatform;
  feedbackCount: number;
  foundingRewardUnlocked: boolean;
  interestedInRoofbid: boolean;
  roofbidCompanyWebsite: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface BetaLocalSession {
  tester: BetaTesterProfile;
  testerToken: string;
  showRoofbidWhisper: boolean;
  savedAt: string;
}

export interface BetaPublicSummary {
  ok: boolean;
  foundingCap: number;
  registeredCrewCount: number;
  iosWaitlistCount: number;
  totalFeedbackCount: number;
  integrationVotes: Record<string, number>;
  error?: string;
}

export interface BetaSignupInput {
  email: string;
  storeEmail?: string;
  testerOptIn?: boolean;
  firstName: string;
  shopName?: string;
  phone?: string;
  primaryTrade: BetaTrade;
  rigCount: BetaRigCount;
  devicePlatform: BetaPlatform;
}

export interface BetaSignupResponse {
  ok: boolean;
  tester: BetaTesterProfile | null;
  testerToken: string;
  showRoofbidWhisper: boolean;
  error?: string;
}

export interface FieldFeedbackInput {
  email?: string;
  testerToken?: string;
  feedbackType: FeedbackType;
  area?: BugArea | string;
  severity?: BugSeverity;
  title: string;
  details?: string;
  integrations?: string[];
  deviceInfo?: string;
}

export interface FieldFeedbackResponse {
  ok: boolean;
  feedbackCount: number;
  foundingRewardUnlocked: boolean;
  rewardTarget: number;
  integrationVotes: Record<string, number>;
  error?: string;
}

export interface RoofbidInterestInput {
  email?: string;
  companyName?: string;
  website?: string;
  testerToken?: string;
}

export interface RoofbidInterestResponse {
  ok: boolean;
  url: string;
  error?: string;
}

export interface RewardProgress {
  count: number;
  rewardTarget: number;
  remaining: number;
  percent: number;
  unlocked: boolean;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function shouldShowRoofbidWhisper(
  trade: BetaTrade | string,
  rigCount: BetaRigCount | string
): boolean {
  return trade === 'roofing_exteriors' || rigCount !== 'solo';
}

export function computeRewardProgress(count: number): RewardProgress {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const remaining = Math.max(0, REWARD_TARGET - safeCount);
  const percent = Math.min(100, Math.round((safeCount / REWARD_TARGET) * 100));
  return {
    count: safeCount,
    rewardTarget: REWARD_TARGET,
    remaining,
    percent,
    unlocked: safeCount >= REWARD_TARGET,
  };
}

export async function loadSavedBetaSession(): Promise<BetaLocalSession | null> {
  try {
    const raw = await AsyncStorage.getItem(BETA_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BetaLocalSession> | null;
    if (!parsed || !parsed.tester || typeof parsed.tester.email !== 'string') {
      return null;
    }
    return {
      tester: parsed.tester,
      testerToken: typeof parsed.testerToken === 'string' ? parsed.testerToken : '',
      showRoofbidWhisper: Boolean(parsed.showRoofbidWhisper),
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function saveBetaSession(session: BetaLocalSession | null): Promise<void> {
  try {
    if (!session) {
      await AsyncStorage.removeItem(BETA_SESSION_STORAGE_KEY);
      return;
    }
    await AsyncStorage.setItem(BETA_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Non-fatal in private browsing or test environments
  }
}

function getBetaIntakeConfig(): { endpoint: string; anonKey: string } | null {
  const baseUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  if (!baseUrl) return null;
  const anonKey = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();
  return {
    endpoint: `${baseUrl}/functions/v1/beta-intake`,
    anonKey,
  };
}

function buildHeaders(anonKey: string, includeJsonContentType = true): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeJsonContentType) {
    headers['Content-Type'] = 'application/json';
  }
  if (anonKey) {
    headers.apikey = anonKey;
    headers.Authorization = `Bearer ${anonKey}`;
  }
  return headers;
}

const REQUEST_TIMEOUT_MS = 10000;

async function fetchWithTimeout(
  url: string,
  init: RequestInit
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function emptyIntegrationVotes(): Record<string, number> {
  const votes: Record<string, number> = {};
  for (const opt of INTEGRATION_OPTIONS) {
    votes[opt.id] = 0;
  }
  return votes;
}

export async function fetchBetaPublicSummary(): Promise<BetaPublicSummary> {
  const cfg = getBetaIntakeConfig();
  if (!cfg) {
    return {
      ok: false,
      foundingCap: FOUNDING_CREW_CAP,
      registeredCrewCount: 0,
      iosWaitlistCount: 0,
      totalFeedbackCount: 0,
      integrationVotes: emptyIntegrationVotes(),
      error: 'Beta intake service is not configured.',
    };
  }

  try {
    const resp = await fetchWithTimeout(`${cfg.endpoint}?action=public_summary`, {
      method: 'GET',
      headers: buildHeaders(cfg.anonKey, false),
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || data.ok === false) {
      return {
        ok: false,
        foundingCap: FOUNDING_CREW_CAP,
        registeredCrewCount: 0,
        iosWaitlistCount: 0,
        totalFeedbackCount: 0,
        integrationVotes: emptyIntegrationVotes(),
        error: typeof data.error === 'string' ? data.error : 'Unable to load beta stats.',
      };
    }

    return {
      ok: true,
      foundingCap: Number(data.foundingCap ?? FOUNDING_CREW_CAP),
      registeredCrewCount: Math.max(0, Number(data.registeredCrewCount ?? 0)),
      iosWaitlistCount: Math.max(0, Number(data.iosWaitlistCount ?? 0)),
      totalFeedbackCount: Math.max(0, Number(data.totalFeedbackCount ?? 0)),
      integrationVotes:
        data.integrationVotes && typeof data.integrationVotes === 'object'
          ? (data.integrationVotes as Record<string, number>)
          : emptyIntegrationVotes(),
    };
  } catch (err) {
    return {
      ok: false,
      foundingCap: FOUNDING_CREW_CAP,
      registeredCrewCount: 0,
      iosWaitlistCount: 0,
      totalFeedbackCount: 0,
      integrationVotes: emptyIntegrationVotes(),
      error: err instanceof Error ? err.message : 'Network error loading beta summary.',
    };
  }
}

export async function submitBetaSignup(input: BetaSignupInput): Promise<BetaSignupResponse> {
  const cfg = getBetaIntakeConfig();
  if (!cfg) {
    return {
      ok: false,
      tester: null,
      testerToken: '',
      showRoofbidWhisper: shouldShowRoofbidWhisper(input.primaryTrade, input.rigCount),
      error: 'Beta signup service is not configured.',
    };
  }

  const email = normalizeEmail(input.email);
  const storeEmail = normalizeEmail(input.storeEmail ?? '') || email;

  try {
    const resp = await fetchWithTimeout(cfg.endpoint, {
      method: 'POST',
      headers: buildHeaders(cfg.anonKey),
      body: JSON.stringify({
        action: 'signup',
        email,
        storeEmail,
        testerOptIn: input.testerOptIn ?? true,
        firstName: input.firstName.trim(),
        shopName: (input.shopName ?? '').trim(),
        phone: (input.phone ?? '').trim(),
        primaryTrade: input.primaryTrade,
        rigCount: input.rigCount,
        devicePlatform: input.devicePlatform,
      }),
    });

    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || data.ok !== true || !data.tester) {
      return {
        ok: false,
        tester: null,
        testerToken: '',
        showRoofbidWhisper: shouldShowRoofbidWhisper(input.primaryTrade, input.rigCount),
        error: typeof data.error === 'string' ? data.error : 'Unable to register for beta.',
      };
    }

    const tester = data.tester as BetaTesterProfile;
    const testerToken = typeof data.testerToken === 'string' ? data.testerToken : '';
    const showRoofbidWhisper = Boolean(data.showRoofbidWhisper);

    await saveBetaSession({
      tester,
      testerToken,
      showRoofbidWhisper,
      savedAt: new Date().toISOString(),
    });

    return {
      ok: true,
      tester,
      testerToken,
      showRoofbidWhisper,
    };
  } catch (err) {
    return {
      ok: false,
      tester: null,
      testerToken: '',
      showRoofbidWhisper: shouldShowRoofbidWhisper(input.primaryTrade, input.rigCount),
      error: err instanceof Error ? err.message : 'Network error submitting signup.',
    };
  }
}

export async function submitFieldFeedback(
  input: FieldFeedbackInput
): Promise<FieldFeedbackResponse> {
  const cfg = getBetaIntakeConfig();
  if (!cfg) {
    return {
      ok: false,
      feedbackCount: 0,
      foundingRewardUnlocked: false,
      rewardTarget: REWARD_TARGET,
      integrationVotes: emptyIntegrationVotes(),
      error: 'Feedback service is not configured.',
    };
  }

  try {
    const resp = await fetchWithTimeout(cfg.endpoint, {
      method: 'POST',
      headers: buildHeaders(cfg.anonKey),
      body: JSON.stringify({
        action: 'feedback',
        email: input.email ? normalizeEmail(input.email) : '',
        testerToken: input.testerToken ?? '',
        feedbackType: input.feedbackType,
        area: input.area ?? '',
        severity: input.severity ?? 'normal',
        title: input.title.trim(),
        details: (input.details ?? '').trim(),
        integrations: Array.isArray(input.integrations) ? input.integrations : [],
        deviceInfo: (input.deviceInfo ?? '').trim(),
      }),
    });

    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || data.ok !== true) {
      return {
        ok: false,
        feedbackCount: Number(data.feedbackCount ?? 0),
        foundingRewardUnlocked: Boolean(data.foundingRewardUnlocked),
        rewardTarget: Number(data.rewardTarget ?? REWARD_TARGET),
        integrationVotes:
          data.integrationVotes && typeof data.integrationVotes === 'object'
            ? (data.integrationVotes as Record<string, number>)
            : emptyIntegrationVotes(),
        error: typeof data.error === 'string' ? data.error : 'Unable to submit field report.',
      };
    }

    const feedbackCount = Math.max(0, Number(data.feedbackCount ?? 0));
    const foundingRewardUnlocked = Boolean(data.foundingRewardUnlocked);

    const existing = await loadSavedBetaSession();
    if (
      existing &&
      (!input.email || normalizeEmail(input.email) === normalizeEmail(existing.tester.email))
    ) {
      await saveBetaSession({
        ...existing,
        tester: {
          ...existing.tester,
          feedbackCount,
          foundingRewardUnlocked,
        },
        savedAt: new Date().toISOString(),
      });
    }

    return {
      ok: true,
      feedbackCount,
      foundingRewardUnlocked,
      rewardTarget: Number(data.rewardTarget ?? REWARD_TARGET),
      integrationVotes:
        data.integrationVotes && typeof data.integrationVotes === 'object'
          ? (data.integrationVotes as Record<string, number>)
          : emptyIntegrationVotes(),
    };
  } catch (err) {
    return {
      ok: false,
      feedbackCount: 0,
      foundingRewardUnlocked: false,
      rewardTarget: REWARD_TARGET,
      integrationVotes: emptyIntegrationVotes(),
      error: err instanceof Error ? err.message : 'Network error submitting feedback.',
    };
  }
}

export async function submitRoofbidInterest(
  input: RoofbidInterestInput
): Promise<RoofbidInterestResponse> {
  const cfg = getBetaIntakeConfig();
  if (!cfg) {
    return {
      ok: false,
      url: ROOFBID_URL,
      error: 'RoofBid intake service is not configured.',
    };
  }

  try {
    const resp = await fetchWithTimeout(cfg.endpoint, {
      method: 'POST',
      headers: buildHeaders(cfg.anonKey),
      body: JSON.stringify({
        action: 'roofbid_interest',
        email: input.email ? normalizeEmail(input.email) : '',
        companyName: (input.companyName ?? '').trim(),
        website: (input.website ?? '').trim(),
        testerToken: input.testerToken ?? '',
      }),
    });

    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || data.ok !== true) {
      return {
        ok: false,
        url: ROOFBID_URL,
        error: typeof data.error === 'string' ? data.error : 'Unable to save RoofBid interest.',
      };
    }

    const existing = await loadSavedBetaSession();
    if (existing) {
      await saveBetaSession({
        ...existing,
        tester: {
          ...existing.tester,
          interestedInRoofbid: true,
          roofbidCompanyWebsite:
            (input.website ?? '').trim() || existing.tester.roofbidCompanyWebsite,
        },
        savedAt: new Date().toISOString(),
      });
    }

    return {
      ok: true,
      url: typeof data.url === 'string' && data.url ? data.url : ROOFBID_URL,
    };
  } catch (err) {
    return {
      ok: false,
      url: ROOFBID_URL,
      error: err instanceof Error ? err.message : 'Network error saving RoofBid interest.',
    };
  }
}
