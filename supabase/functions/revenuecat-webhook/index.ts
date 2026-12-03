import { createClient } from 'npm:@supabase/supabase-js@2';

const PREMIUM_EVENTS = new Set([
  'INITIAL_PURCHASE',
  'RENEWAL',
  'UNCANCELLATION',
  'PRODUCT_CHANGE',
  'SUBSCRIPTION_EXTENDED',
]);

const FREE_EVENTS = new Set(['EXPIRATION']);

async function timingSafeAuthEquals(provided: string, expected: string): Promise<boolean> {
  if (!provided || !expected) return false;
  const encoder = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(provided)),
    crypto.subtle.digest('SHA-256', encoder.encode(expected)),
  ]);
  const bytesA = new Uint8Array(hashA);
  const bytesB = new Uint8Array(hashB);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < bytesA.length; i++) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'method_not_allowed' }, 405);
  }

  const expectedSecret = Deno.env.get('REVENUECAT_WEBHOOK_AUTH') ?? '';
  const providedAuth = req.headers.get('Authorization') ?? '';

  const isValidAuth = await timingSafeAuthEquals(providedAuth, expectedSecret);
  if (!isValidAuth) {
    return jsonResponse({ error: 'unauthorized' }, 401);
  }

  let payload: { event?: { type?: string; app_user_id?: string } };
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400);
  }

  const eventType = payload?.event?.type ?? '';
  const appUserId = payload?.event?.app_user_id ?? '';

  if (eventType === 'TEST') {
    return jsonResponse({ received: true }, 200);
  }

  let nextPlan: 'free' | 'premium' | null = null;
  if (PREMIUM_EVENTS.has(eventType)) {
    nextPlan = 'premium';
  } else if (FREE_EVENTS.has(eventType)) {
    nextPlan = 'free';
  }

  if (!nextPlan || !appUserId) {
    return jsonResponse({ received: true }, 200);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

  let profileUpdate: {
    plan: 'free' | 'premium';
    plan_source: 'revenuecat' | 'tester_grant' | null;
    plan_expires_at: string | null;
  };

  if (nextPlan === 'premium') {
    profileUpdate = {
      plan: 'premium',
      plan_source: 'revenuecat',
      plan_expires_at: null,
    };
  } else {
    const nowIso = new Date().toISOString();
    const { data: openGrant } = await supabaseAdmin
      .from('tester_grants')
      .select('ends_at')
      .eq('user_id', appUserId)
      .is('revoked_at', null)
      .lte('starts_at', nowIso)
      .gt('ends_at', nowIso)
      .order('ends_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (typeof openGrant?.ends_at === 'string' && openGrant.ends_at) {
      profileUpdate = {
        plan: 'premium',
        plan_source: 'tester_grant',
        plan_expires_at: openGrant.ends_at,
      };
    } else {
      profileUpdate = {
        plan: 'free',
        plan_source: null,
        plan_expires_at: null,
      };
    }
  }

  const { error } = await supabaseAdmin
    .from('profiles')
    .update(profileUpdate)
    .eq('id', appUserId);

  if (error) {
    return jsonResponse({ error: 'database_update_failed' }, 500);
  }

  return jsonResponse({ received: true }, 200);
});
