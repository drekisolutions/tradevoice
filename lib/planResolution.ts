import type { PlanTier } from './types';

export interface EffectivePlanInput {
  /**
   * Plan from a successful cloud read.
   * Null means signed out, or cloud state was not loaded.
   */
  cloudPlan: PlanTier | null;
  planExpiresAt?: string | null;
  hasActiveRevenueCat?: boolean;
  nowMs?: number;
}

export interface TesterGrantWindow {
  startsAt: string;
  endsAt: string;
  revokedAt?: string | null;
}

/**
 * True when a named tester grant is inside its window.
 * Matches the SQL rules: revoked grants are dead, and ends_at is exclusive.
 */
export function isTesterGrantActive(
  grant: TesterGrantWindow,
  nowMs = Date.now()
): boolean {
  if (grant.revokedAt) return false;
  const starts = Date.parse(grant.startsAt);
  const ends = Date.parse(grant.endsAt);
  if (Number.isNaN(starts) || Number.isNaN(ends)) return false;
  return starts <= nowMs && ends > nowMs;
}

/**
 * True when profiles.plan_expires_at is set and has been reached.
 * A missing or unparseable timestamp does not expire the row.
 * The instant of ends_at counts as expired (`<=`), same as expire_tester_grants().
 */
export function isPlanExpiryElapsed(
  planExpiresAt: string | null | undefined,
  nowMs = Date.now()
): boolean {
  if (!planExpiresAt) return false;
  const expiresAt = Date.parse(planExpiresAt);
  if (Number.isNaN(expiresAt)) return false;
  return expiresAt <= nowMs;
}

/**
 * Server plan is the source of truth once cloud state has loaded.
 * The device's previous plan is intentionally not an input: a local
 * premium flag must not outlive a cloud downgrade.
 * An active RevenueCat `premium` entitlement still counts as Pro.
 */
export function resolveEffectivePlan(input: EffectivePlanInput): PlanTier {
  if (input.hasActiveRevenueCat) return 'premium';
  if (input.cloudPlan !== 'premium') return 'free';
  if (isPlanExpiryElapsed(input.planExpiresAt, input.nowMs)) return 'free';
  return 'premium';
}

/** Sign-out drops a tester grant. A live Play entitlement can keep Pro. */
export function planAfterSignOut(hasActiveRevenueCat: boolean): PlanTier {
  return resolveEffectivePlan({
    cloudPlan: null,
    hasActiveRevenueCat,
  });
}

/**
 * Switching accounts drops the previous plan immediately so one
 * phone cannot keep another account's tester grant if sync fails.
 * The same account keeps its plan until a cloud read replaces it.
 */
export function planOnAccountChange(input: {
  previousUserId: string | null;
  nextUserId: string | null;
  previousPlan: PlanTier;
}): PlanTier {
  if (input.previousUserId === input.nextUserId) return input.previousPlan;
  return 'free';
}
