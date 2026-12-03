import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  isPlanExpiryElapsed,
  isTesterGrantActive,
  planAfterSignOut,
  planOnAccountChange,
  resolveEffectivePlan,
} from '../lib/planResolution.ts';

const NOW = Date.parse('2026-12-03T18:00:00.000Z');
const PAST = '2026-12-01T00:00:00.000Z';
const FUTURE = '2026-12-31T23:59:00.000Z';

describe('resolveEffectivePlan', () => {
  it('uses the cloud plan and ignores a previous local premium', () => {
    assert.equal(
      resolveEffectivePlan({ cloudPlan: 'free', nowMs: NOW }),
      'free'
    );
    assert.equal(
      resolveEffectivePlan({ cloudPlan: 'premium', nowMs: NOW }),
      'premium'
    );
  });

  it('treats a reached plan_expires_at as free', () => {
    assert.equal(
      resolveEffectivePlan({
        cloudPlan: 'premium',
        planExpiresAt: PAST,
        nowMs: NOW,
      }),
      'free'
    );
    assert.equal(
      resolveEffectivePlan({
        cloudPlan: 'premium',
        planExpiresAt: new Date(NOW).toISOString(),
        nowMs: NOW,
      }),
      'free'
    );
  });

  it('keeps Pro while the tester window is still open', () => {
    assert.equal(
      resolveEffectivePlan({
        cloudPlan: 'premium',
        planExpiresAt: FUTURE,
        nowMs: NOW,
      }),
      'premium'
    );
  });

  it('keeps an active RevenueCat entitlement even when the server plan is free or expired', () => {
    assert.equal(
      resolveEffectivePlan({
        cloudPlan: 'free',
        hasActiveRevenueCat: true,
        nowMs: NOW,
      }),
      'premium'
    );
    assert.equal(
      resolveEffectivePlan({
        cloudPlan: 'premium',
        planExpiresAt: PAST,
        hasActiveRevenueCat: true,
        nowMs: NOW,
      }),
      'premium'
    );
  });

  it('is free when signed out and Play has no entitlement', () => {
    assert.equal(planAfterSignOut(false), 'free');
    assert.equal(
      resolveEffectivePlan({ cloudPlan: null, hasActiveRevenueCat: false }),
      'free'
    );
  });

  it('stays Pro after sign-out only when RevenueCat is still active', () => {
    assert.equal(planAfterSignOut(true), 'premium');
  });

  it('does not expire a paid plan that has no end timestamp', () => {
    assert.equal(isPlanExpiryElapsed(null, NOW), false);
    assert.equal(isPlanExpiryElapsed('', NOW), false);
    assert.equal(isPlanExpiryElapsed('not-a-date', NOW), false);
    assert.equal(
      resolveEffectivePlan({
        cloudPlan: 'premium',
        planExpiresAt: null,
        nowMs: NOW,
      }),
      'premium'
    );
  });
});

describe('account switch', () => {
  it('drops Pro when the signed-in account changes or signs out', () => {
    assert.equal(
      planOnAccountChange({
        previousUserId: 'user-a',
        nextUserId: 'user-b',
        previousPlan: 'premium',
      }),
      'free'
    );
    assert.equal(
      planOnAccountChange({
        previousUserId: 'user-a',
        nextUserId: null,
        previousPlan: 'premium',
      }),
      'free'
    );
  });

  it('keeps the current plan when the same account hydrates again', () => {
    assert.equal(
      planOnAccountChange({
        previousUserId: 'user-a',
        nextUserId: 'user-a',
        previousPlan: 'premium',
      }),
      'premium'
    );
    assert.equal(
      planOnAccountChange({
        previousUserId: null,
        nextUserId: null,
        previousPlan: 'free',
      }),
      'free'
    );
  });
});

describe('tester grant window', () => {
  it('is active only inside starts_at and ends_at, and dead once revoked', () => {
    assert.equal(
      isTesterGrantActive(
        { startsAt: PAST, endsAt: FUTURE, revokedAt: null },
        NOW
      ),
      true
    );
    assert.equal(
      isTesterGrantActive(
        { startsAt: PAST, endsAt: FUTURE, revokedAt: PAST },
        NOW
      ),
      false
    );
    assert.equal(
      isTesterGrantActive({ startsAt: PAST, endsAt: PAST }, NOW),
      false
    );
    assert.equal(
      isTesterGrantActive(
        { startsAt: PAST, endsAt: new Date(NOW).toISOString() },
        NOW
      ),
      false
    );
    assert.equal(
      isTesterGrantActive({ startsAt: FUTURE, endsAt: FUTURE }, NOW),
      false
    );
  });
});

describe('plan merge is wired to the cloud read and sign-out', () => {
  const root = resolve(import.meta.dirname, '..');
  const store = readFileSync(resolve(root, 'store/useTradeVoiceStore.ts'), 'utf8');
  const settings = readFileSync(resolve(root, 'app/(tabs)/settings.tsx'), 'utf8');
  const layout = readFileSync(resolve(root, 'app/_layout.tsx'), 'utf8');

  it('does not OR local premium over a cloud free plan', () => {
    assert.match(store, /resolveEffectivePlan\(/);
    assert.doesNotMatch(
      store,
      /cloud\.profile\?\.plan === 'premium' \|\| state\.plan === 'premium'/
    );
  });

  it('signs out through planAfterSignOut', () => {
    assert.match(settings, /planAfterSignOut\(stillPro\)/);
    assert.match(layout, /planAfterSignOut\(activePro\)/);
  });
});
