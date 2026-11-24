import { Platform } from 'react-native';
import Purchases, {
  PURCHASES_ERROR_CODE,
  type CustomerInfo,
  type PurchasesOffering,
  type PurchasesPackage,
} from 'react-native-purchases';

export const PREMIUM_ENTITLEMENT = 'premium';
export const DEFAULT_OFFERING_ID = 'default';

const REVENUECAT_ANDROID_API_KEY = (
  process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY ?? ''
).trim();

let configured = false;

function isNativeStorePlatform(): boolean {
  return Platform.OS === 'android' || Platform.OS === 'ios';
}

function hasActivePremiumEntitlement(customerInfo: CustomerInfo | null | undefined): boolean {
  if (!customerInfo) return false;
  return Boolean(customerInfo.entitlements?.active?.[PREMIUM_ENTITLEMENT]?.isActive);
}

function isPurchasesCancelledError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as { userCancelled?: boolean; code?: string };
  if (candidate.userCancelled === true) return true;
  return candidate.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR;
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === 'string' && msg) return msg;
  }
  return fallback;
}

async function ensureConfigured(): Promise<boolean> {
  if (!isNativeStorePlatform()) return false;
  if (configured) return true;
  try {
    const alreadyConfigured = await Purchases.isConfigured();
    if (alreadyConfigured) {
      configured = true;
      return true;
    }
  } catch {
    // Fall through to check initPurchases
  }
  return initPurchases();
}

export async function initPurchases(userId?: string): Promise<boolean> {
  if (!isNativeStorePlatform()) {
    return false;
  }
  if (!REVENUECAT_ANDROID_API_KEY) {
    return false;
  }

  try {
    const alreadyConfigured = await Purchases.isConfigured().catch(() => configured);
    if (!alreadyConfigured && !configured) {
      Purchases.configure({
        apiKey: REVENUECAT_ANDROID_API_KEY,
        appUserID: userId || undefined,
      });
      configured = true;
    } else if (userId) {
      await Purchases.logIn(userId);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Ties RevenueCat `appUserID` to the verified Supabase user UUID, or resets to
 * an anonymous RevenueCat user on sign-out.
 */
export async function syncPurchasesUser(userId?: string): Promise<boolean> {
  const ready = await ensureConfigured();
  if (!ready) return false;

  try {
    if (userId) {
      const result = await Purchases.logIn(userId);
      return hasActivePremiumEntitlement(result.customerInfo);
    }
    const isAnon = await Purchases.isAnonymous().catch(() => true);
    if (!isAnon) {
      const info = await Purchases.logOut();
      return hasActivePremiumEntitlement(info);
    }
    const info = await Purchases.getCustomerInfo();
    return hasActivePremiumEntitlement(info);
  } catch {
    return false;
  }
}

export interface ActiveOfferings {
  monthly: PurchasesPackage | null;
  annual: PurchasesPackage | null;
}

/**
 * Returns `{ monthly, annual }` strictly from `offering.monthly` and `offering.annual`.
 * Fails closed: NEVER falls back to `availablePackages[0]`.
 */
export async function getActiveOfferings(): Promise<ActiveOfferings> {
  const ready = await ensureConfigured();
  if (!ready) {
    return { monthly: null, annual: null };
  }

  try {
    const offerings = await Purchases.getOfferings();
    const targetOffering: PurchasesOffering | null =
      offerings.all?.[DEFAULT_OFFERING_ID] ?? offerings.current ?? null;

    if (!targetOffering) {
      return { monthly: null, annual: null };
    }

    return {
      monthly: targetOffering.monthly ?? null,
      annual: targetOffering.annual ?? null,
    };
  } catch {
    return { monthly: null, annual: null };
  }
}

export interface PurchaseResult {
  ok: boolean;
  isPremium: boolean;
  cancelled?: boolean;
  error?: string;
}

export async function purchasePlan(term: 'monthly' | 'annual'): Promise<PurchaseResult> {
  if (!isNativeStorePlatform()) {
    return {
      ok: false,
      isPremium: false,
      error: 'In-app subscriptions are available on Android via Google Play.',
    };
  }

  const ready = await ensureConfigured();
  if (!ready) {
    return {
      ok: false,
      isPremium: false,
      error: 'Google Play Billing is not configured yet.',
    };
  }

  try {
    const offerings = await getActiveOfferings();
    const pkg = term === 'annual' ? offerings.annual : offerings.monthly;

    if (!pkg) {
      return {
        ok: false,
        isPremium: false,
        error: `No ${term} subscription package is currently available.`,
      };
    }

    const { customerInfo } = await Purchases.purchasePackage(pkg);
    const isPremium = hasActivePremiumEntitlement(customerInfo);
    return {
      ok: isPremium,
      isPremium,
      error: isPremium ? undefined : 'Subscription did not activate the premium entitlement.',
    };
  } catch (err) {
    if (isPurchasesCancelledError(err)) {
      return {
        ok: false,
        isPremium: false,
        cancelled: true,
      };
    }
    return {
      ok: false,
      isPremium: false,
      error: extractErrorMessage(err, 'Unable to complete purchase.'),
    };
  }
}

export async function restorePurchases(): Promise<{
  ok: boolean;
  isPremium: boolean;
  error?: string;
}> {
  if (!isNativeStorePlatform()) {
    return {
      ok: false,
      isPremium: false,
      error: 'Restore Purchases is available on Android via Google Play.',
    };
  }

  const ready = await ensureConfigured();
  if (!ready) {
    return {
      ok: false,
      isPremium: false,
      error: 'Google Play Billing is not configured yet.',
    };
  }

  try {
    const customerInfo = await Purchases.restorePurchases();
    const isPremium = hasActivePremiumEntitlement(customerInfo);
    return {
      ok: true,
      isPremium,
    };
  } catch (err) {
    return {
      ok: false,
      isPremium: false,
      error: extractErrorMessage(err, 'Unable to restore purchases.'),
    };
  }
}

export async function checkPremiumEntitlement(): Promise<boolean> {
  const ready = await ensureConfigured();
  if (!ready) return false;

  try {
    const customerInfo = await Purchases.getCustomerInfo();
    return hasActivePremiumEntitlement(customerInfo);
  } catch {
    return false;
  }
}
