import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  computeRewardProgress,
  fetchBetaPublicSummary,
  FOUNDING_CREW_CAP,
  INTEGRATION_OPTIONS,
  normalizeEmail,
  REWARD_TARGET,
  ROOFBID_URL,
  shouldShowRoofbidWhisper,
  submitBetaSignup,
  submitFieldFeedback,
  submitRoofbidInterest,
} from '../lib/betaApi.ts';

const BETA_MIGRATION_PATH = resolve(
  import.meta.dirname,
  '../supabase/migrations/20261125000002_beta_signups_and_feedback.sql'
);

const originalFetch = globalThis.fetch;
const originalSupabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const originalAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalSupabaseUrl === undefined) {
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  } else {
    process.env.EXPO_PUBLIC_SUPABASE_URL = originalSupabaseUrl;
  }
  if (originalAnonKey === undefined) {
    delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  } else {
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = originalAnonKey;
  }
});

describe('betaApi pure helpers & catalog constants', () => {
  it('normalizes email addresses cleanly', () => {
    assert.equal(normalizeEmail('  Dave.Miller@Shop.COM  '), 'dave.miller@shop.com');
    assert.equal(normalizeEmail(''), '');
  });

  it('triggers RoofBid whisper only for roofing_exteriors or multi-truck crews', () => {
    assert.equal(shouldShowRoofbidWhisper('roofing_exteriors', 'solo'), true);
    assert.equal(shouldShowRoofbidWhisper('roofing_exteriors', '2_to_5'), true);
    assert.equal(shouldShowRoofbidWhisper('plumbing', '2_to_5'), true);
    assert.equal(shouldShowRoofbidWhisper('hvac', '6_plus'), true);
    assert.equal(shouldShowRoofbidWhisper('plumbing', 'solo'), false);
    assert.equal(shouldShowRoofbidWhisper('electrical', 'solo'), false);
    assert.equal(shouldShowRoofbidWhisper('general', 'solo'), false);
  });

  it('computes Founding Reward progress accurately with target 3', () => {
    assert.equal(REWARD_TARGET, 3);
    assert.equal(FOUNDING_CREW_CAP, 100);

    assert.deepEqual(computeRewardProgress(0), {
      count: 0,
      rewardTarget: 3,
      remaining: 3,
      percent: 0,
      unlocked: false,
    });
    assert.deepEqual(computeRewardProgress(2), {
      count: 2,
      rewardTarget: 3,
      remaining: 1,
      percent: 67,
      unlocked: false,
    });
    assert.deepEqual(computeRewardProgress(3), {
      count: 3,
      rewardTarget: 3,
      remaining: 0,
      percent: 100,
      unlocked: true,
    });
    assert.deepEqual(computeRewardProgress(7), {
      count: 7,
      rewardTarget: 3,
      remaining: 0,
      percent: 100,
      unlocked: true,
    });
    assert.deepEqual(computeRewardProgress(-4), {
      count: 0,
      rewardTarget: 3,
      remaining: 3,
      percent: 0,
      unlocked: false,
    });
  });

  it('exposes all expected integrations with RoofBid AI flagged Dreki-native', () => {
    const ids = INTEGRATION_OPTIONS.map((o) => o.id);
    assert.deepEqual(ids, [
      'quickbooks',
      'square_stripe',
      'venmo_zelle',
      'google_calendar',
      'companycam',
      'jobber_housecall',
      'supply_pricebooks',
      'roofbid_ai',
    ]);
    const roofbid = INTEGRATION_OPTIONS.find((o) => o.id === 'roofbid_ai');
    assert.equal(roofbid?.isDrekiNative, true);
  });
});

describe('betaApi network wrappers (mocked fetch)', () => {
  it('submits signup, feedback, public_summary, and roofbid_interest payloads cleanly', async () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-test-key';

    const calls: Array<{ url: string; method: string; body: Record<string, unknown> | null }> = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null;
      calls.push({ url, method, body });

      if (method === 'GET') {
        return new Response(
          JSON.stringify({
            ok: true,
            foundingCap: 100,
            registeredCrewCount: 14,
            iosWaitlistCount: 5,
            totalFeedbackCount: 9,
            integrationVotes: { quickbooks: 4, roofbid_ai: 2 },
          }),
          { status: 200 }
        );
      }

      if (body?.action === 'signup') {
        return new Response(
          JSON.stringify({
            ok: true,
            testerToken: 'wv_bt_test123',
            showRoofbidWhisper: true,
            tester: {
              id: 'tester-1',
              email: body.email,
              storeEmail: body.storeEmail,
              testerOptIn: body.testerOptIn,
              firstName: body.firstName,
              shopName: body.shopName,
              phone: body.phone,
              primaryTrade: body.primaryTrade,
              rigCount: body.rigCount,
              devicePlatform: body.devicePlatform,
              feedbackCount: 0,
              foundingRewardUnlocked: false,
              interestedInRoofbid: false,
              roofbidCompanyWebsite: '',
            },
          }),
          { status: 200 }
        );
      }

      if (body?.action === 'feedback') {
        return new Response(
          JSON.stringify({
            ok: true,
            feedbackCount: 3,
            foundingRewardUnlocked: true,
            rewardTarget: 3,
            integrationVotes: { quickbooks: 5, roofbid_ai: 2 },
          }),
          { status: 200 }
        );
      }

      return new Response(JSON.stringify({ ok: true, url: ROOFBID_URL }), { status: 200 });
    }) as typeof fetch;

    const summary = await fetchBetaPublicSummary();
    assert.equal(summary.ok, true);
    assert.equal(summary.registeredCrewCount, 14);

    const signup = await submitBetaSignup({
      email: '  Boss@ApexRoofing.COM ',
      storeEmail: ' boss.play@gmail.com ',
      firstName: 'Rick',
      shopName: 'Apex Roofing',
      primaryTrade: 'roofing_exteriors',
      rigCount: '2_to_5',
      devicePlatform: 'both',
    });
    assert.equal(signup.ok, true);
    assert.equal(signup.testerToken, 'wv_bt_test123');
    assert.equal(calls[1]?.body?.email, 'boss@apexroofing.com');
    assert.equal(calls[1]?.body?.storeEmail, 'boss.play@gmail.com');

    const feedback = await submitFieldFeedback({
      email: 'Boss@ApexRoofing.COM',
      testerToken: 'wv_bt_test123',
      feedbackType: 'integration',
      title: 'QuickBooks sync',
      integrations: ['quickbooks'],
    });
    assert.equal(feedback.ok, true);
    assert.equal(feedback.feedbackCount, 3);
    assert.equal(feedback.foundingRewardUnlocked, true);

    const roofbid = await submitRoofbidInterest({
      email: 'Boss@ApexRoofing.COM',
      companyName: 'Apex Roofing',
      website: 'https://apexroofing.example',
      testerToken: 'wv_bt_test123',
    });
    assert.equal(roofbid.ok, true);
    assert.equal(roofbid.url, ROOFBID_URL);
  });
});

describe('Beta SQL migration RLS & Founding Pro auto-unlock audit', () => {
  const sql = readFileSync(BETA_MIGRATION_PATH, 'utf8');

  it('enables RLS on beta_testers and field_feedback with zero anon leaks or 42P17 recursion', () => {
    for (const tbl of ['beta_testers', 'field_feedback']) {
      assert.match(
        sql,
        new RegExp(`alter\\s+table\\s+public\\.${tbl}\\s+enable\\s+row\\s+level\\s+security`, 'i')
      );
    }

    assert.match(sql, /store_email\s+text\s+not\s+null/i);
    assert.match(sql, /tester_opt_in\s+boolean\s+not\s+null/i);

    const policyBlocks = sql.match(/create\s+policy\s+[\s\S]*?;/gi) ?? [];
    assert.equal(policyBlocks.length, 2);

    for (const block of policyBlocks) {
      const tableMatch = block.match(/\bon\s+(?:public\.)?([a-z0-9_]+)/i);
      assert.ok(tableMatch);
      const tableName = tableMatch[1].toLowerCase();
      assert.match(block, /\bfor\s+select\b/i);
      assert.match(block, /\bto\s+authenticated\b/i);
      assert.doesNotMatch(block, /\bto\s+anon\b/i);
      assert.match(block, /auth\.jwt\(\)\s*->>\s*'email'/i);
      assert.ok(!block.toLowerCase().includes(`from ${tableName}`));
      assert.ok(!block.toLowerCase().includes(`from public.${tableName}`));
    }
  });

  it('updates lock_plan_column and handle_new_user for Founding Pro while protecting UPDATEs', () => {
    assert.match(sql, /create\s+or\s+replace\s+function\s+public\.lock_plan_column\(\)/i);
    assert.match(sql, /create\s+or\s+replace\s+function\s+public\.handle_new_user\(\)/i);
    assert.match(sql, /from\s+auth\.users\s+u[\s\S]*join\s+public\.beta_testers\s+bt/i);
    assert.match(sql, /new\.plan\s*:=\s*old\.plan/i);
    assert.match(sql, /grant\s+execute\s+on\s+function\s+public\.upgrade_beta_tester_profile\(text\)\s+to\s+service_role/i);
  });
});
