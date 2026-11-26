import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

const FOUNDING_CAP = 100;
const REWARD_TARGET = 3;
const ROOFBID_URL = 'https://roofbid.dreki-solutions.ai';

const VALID_PLATFORMS = new Set(['android', 'ios', 'both']);
const VALID_TRADES = new Set([
  'plumbing',
  'electrical',
  'hvac',
  'roofing_exteriors',
  'handyman',
  'mechanic',
  'landscaping',
  'general',
]);
const VALID_RIGS = new Set(['solo', '2_to_5', '6_plus']);
const VALID_FEEDBACK_TYPES = new Set(['bug', 'feature', 'integration']);
const VALID_SEVERITIES = new Set(['minor', 'slowed_down', 'blocked_job', 'normal']);
const INTEGRATION_IDS = [
  'quickbooks',
  'square_stripe',
  'venmo_zelle',
  'google_calendar',
  'companycam',
  'jobber_housecall',
  'supply_pricebooks',
  'roofbid_ai',
] as const;
const VALID_INTEGRATIONS = new Set<string>(INTEGRATION_IDS);

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function normalizeEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

function isValidEmail(email: string): boolean {
  return email.length > 3 && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function clampString(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

function shouldShowRoofbidWhisper(trade: string, rigCount: string): boolean {
  return trade === 'roofing_exteriors' || rigCount !== 'solo';
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateTesterToken(): string {
  const rand = new Uint8Array(24);
  crypto.getRandomValues(rand);
  const hex = Array.from(rand)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `wv_bt_${hex}`;
}

interface TesterRow {
  id: string;
  email: string;
  store_email: string;
  tester_opt_in: boolean;
  first_name: string;
  shop_name: string;
  phone: string;
  primary_trade: string;
  rig_count: string;
  device_platform: string;
  feedback_count: number;
  founding_reward_unlocked: boolean;
  interested_in_roofbid: boolean;
  roofbid_company_website: string;
  created_at: string;
  updated_at: string;
}

function mapTester(row: TesterRow) {
  return {
    id: row.id,
    email: row.email,
    storeEmail: row.store_email,
    testerOptIn: Boolean(row.tester_opt_in),
    firstName: row.first_name,
    shopName: row.shop_name,
    phone: row.phone,
    primaryTrade: row.primary_trade,
    rigCount: row.rig_count,
    devicePlatform: row.device_platform,
    feedbackCount: Math.max(0, Number(row.feedback_count ?? 0)),
    foundingRewardUnlocked: Boolean(row.founding_reward_unlocked),
    interestedInRoofbid: Boolean(row.interested_in_roofbid),
    roofbidCompanyWebsite: row.roofbid_company_website ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function computeIntegrationVotes(
  supabaseAdmin: SupabaseClient
): Promise<{ totalFeedbackCount: number; integrationVotes: Record<string, number> }> {
  const votes: Record<string, number> = {};
  for (const id of INTEGRATION_IDS) {
    votes[id] = 0;
  }

  const { data, count, error } = await supabaseAdmin
    .from('field_feedback')
    .select('integrations', { count: 'exact' });

  if (error || !Array.isArray(data)) {
    return { totalFeedbackCount: 0, integrationVotes: votes };
  }

  for (const row of data) {
    const items = Array.isArray(row.integrations) ? row.integrations : [];
    for (const key of items) {
      if (typeof key === 'string' && VALID_INTEGRATIONS.has(key)) {
        votes[key] = (votes[key] ?? 0) + 1;
      }
    }
  }

  return {
    totalFeedbackCount: typeof count === 'number' ? count : data.length,
    integrationVotes: votes,
  };
}

async function handlePublicSummary(supabaseAdmin: SupabaseClient): Promise<Response> {
  const [testersRes, feedbackStats] = await Promise.all([
    supabaseAdmin.from('beta_testers').select('device_platform', { count: 'exact' }),
    computeIntegrationVotes(supabaseAdmin),
  ]);

  if (testersRes.error) {
    return jsonResponse({ ok: false, error: 'summary_query_failed' }, 500);
  }

  const rows = Array.isArray(testersRes.data) ? testersRes.data : [];
  const registeredCrewCount =
    typeof testersRes.count === 'number' ? testersRes.count : rows.length;
  const iosWaitlistCount = rows.filter(
    (r) => r.device_platform === 'ios' || r.device_platform === 'both'
  ).length;

  return jsonResponse({
    ok: true,
    foundingCap: FOUNDING_CAP,
    registeredCrewCount,
    iosWaitlistCount,
    totalFeedbackCount: feedbackStats.totalFeedbackCount,
    integrationVotes: feedbackStats.integrationVotes,
  });
}

async function handleSignup(
  supabaseAdmin: SupabaseClient,
  body: Record<string, unknown>
): Promise<Response> {
  const email = normalizeEmail(body.email);
  if (!isValidEmail(email)) {
    return jsonResponse({ ok: false, error: 'Please enter a valid work email address.' }, 400);
  }

  const rawStoreEmail = normalizeEmail(body.storeEmail);
  if (rawStoreEmail && !isValidEmail(rawStoreEmail)) {
    return jsonResponse(
      { ok: false, error: 'Please enter a valid Google Play / Apple ID store email.' },
      400
    );
  }
  const storeEmail = rawStoreEmail || email;
  const testerOptIn = typeof body.testerOptIn === 'boolean' ? body.testerOptIn : true;

  const firstName = clampString(body.firstName, 80);
  if (!firstName) {
    return jsonResponse({ ok: false, error: 'First name is required.' }, 400);
  }

  const shopName = clampString(body.shopName, 120);
  const phone = clampString(body.phone, 40);
  const primaryTrade =
    typeof body.primaryTrade === 'string' && VALID_TRADES.has(body.primaryTrade)
      ? body.primaryTrade
      : 'general';
  const rigCount =
    typeof body.rigCount === 'string' && VALID_RIGS.has(body.rigCount) ? body.rigCount : 'solo';
  const devicePlatform =
    typeof body.devicePlatform === 'string' && VALID_PLATFORMS.has(body.devicePlatform)
      ? body.devicePlatform
      : 'android';

  const testerToken = generateTesterToken();
  const testerTokenHash = await sha256Hex(testerToken);

  const { data: existing, error: lookupError } = await supabaseAdmin
    .from('beta_testers')
    .select('*')
    .eq('email', email)
    .maybeSingle();

  if (lookupError) {
    return jsonResponse({ ok: false, error: 'Unable to check beta roster right now.' }, 500);
  }

  let savedRow: TesterRow | null = null;
  if (existing) {
    const { data: updated, error: updateError } = await supabaseAdmin
      .from('beta_testers')
      .update({
        store_email: storeEmail,
        tester_opt_in: testerOptIn,
        first_name: firstName,
        shop_name: shopName || existing.shop_name,
        phone: phone || existing.phone,
        primary_trade: primaryTrade,
        rig_count: rigCount,
        device_platform: devicePlatform,
        tester_token_hash: testerTokenHash,
      })
      .eq('id', existing.id)
      .select('*')
      .single();

    if (updateError || !updated) {
      return jsonResponse({ ok: false, error: 'Unable to update beta signup.' }, 500);
    }
    savedRow = updated as TesterRow;
  } else {
    const { data: inserted, error: insertError } = await supabaseAdmin
      .from('beta_testers')
      .insert({
        email,
        store_email: storeEmail,
        tester_opt_in: testerOptIn,
        first_name: firstName,
        shop_name: shopName,
        phone,
        primary_trade: primaryTrade,
        rig_count: rigCount,
        device_platform: devicePlatform,
        tester_token_hash: testerTokenHash,
      })
      .select('*')
      .single();

    if (insertError || !inserted) {
      return jsonResponse({ ok: false, error: 'Unable to save beta signup.' }, 500);
    }
    savedRow = inserted as TesterRow;
  }

  // Upgrade any existing auth.users profile matching email or store_email to Founding Pro.
  await supabaseAdmin.rpc('upgrade_beta_tester_profile', { target_email: email });
  if (storeEmail !== email) {
    await supabaseAdmin.rpc('upgrade_beta_tester_profile', { target_email: storeEmail });
  }

  return jsonResponse({
    ok: true,
    tester: mapTester(savedRow),
    testerToken,
    showRoofbidWhisper: shouldShowRoofbidWhisper(primaryTrade, rigCount),
  });
}

async function resolveTester(
  supabaseAdmin: SupabaseClient,
  email: string,
  testerToken: string
): Promise<TesterRow | null> {
  if (testerToken) {
    const tokenHash = await sha256Hex(testerToken);
    const { data } = await supabaseAdmin
      .from('beta_testers')
      .select('*')
      .eq('tester_token_hash', tokenHash)
      .maybeSingle();
    if (data) return data as TesterRow;
  }

  if (email && isValidEmail(email)) {
    const { data } = await supabaseAdmin
      .from('beta_testers')
      .select('*')
      .eq('email', email)
      .maybeSingle();
    if (data) return data as TesterRow;
  }

  return null;
}

async function handleFeedback(
  supabaseAdmin: SupabaseClient,
  body: Record<string, unknown>
): Promise<Response> {
  const feedbackType =
    typeof body.feedbackType === 'string' && VALID_FEEDBACK_TYPES.has(body.feedbackType)
      ? body.feedbackType
      : '';
  if (!feedbackType) {
    return jsonResponse({ ok: false, error: 'Invalid feedbackType.' }, 400);
  }

  const email = normalizeEmail(body.email);
  if (email && !isValidEmail(email)) {
    return jsonResponse({ ok: false, error: 'Please enter a valid email address.' }, 400);
  }

  const testerToken = clampString(body.testerToken, 128);
  const area = clampString(body.area, 60);
  const severity =
    typeof body.severity === 'string' && VALID_SEVERITIES.has(body.severity)
      ? body.severity
      : 'normal';
  const details = clampString(body.details, 2000);
  const deviceInfo = clampString(body.deviceInfo, 160);

  const rawIntegrations = Array.isArray(body.integrations) ? body.integrations : [];
  const integrations = Array.from(
    new Set(
      rawIntegrations.filter(
        (item): item is string => typeof item === 'string' && VALID_INTEGRATIONS.has(item)
      )
    )
  );

  let title = clampString(body.title, 160);
  if (feedbackType === 'integration' && !title && integrations.length > 0) {
    title = `Integration Vote: ${integrations.join(', ')}`.slice(0, 160);
  }

  if (!title && !details && integrations.length === 0) {
    return jsonResponse(
      { ok: false, error: 'Please describe your bug/feature or pick an integration.' },
      400
    );
  }

  const tester = await resolveTester(supabaseAdmin, email, testerToken);
  const reporterEmail = tester?.email ?? email;

  const { error: insertError } = await supabaseAdmin.from('field_feedback').insert({
    tester_id: tester?.id ?? null,
    reporter_email: reporterEmail,
    feedback_type: feedbackType,
    area,
    severity,
    title: title || 'Field Report',
    details,
    integrations,
    device_info: deviceInfo,
  });

  if (insertError) {
    return jsonResponse({ ok: false, error: 'Unable to record field report.' }, 500);
  }

  let feedbackCount = 0;
  let foundingRewardUnlocked = false;

  if (tester) {
    const { count } = await supabaseAdmin
      .from('field_feedback')
      .select('id', { count: 'exact', head: true })
      .eq('tester_id', tester.id);

    feedbackCount = typeof count === 'number' ? count : (tester.feedback_count ?? 0) + 1;
    foundingRewardUnlocked = feedbackCount >= REWARD_TARGET;

    await supabaseAdmin
      .from('beta_testers')
      .update({
        feedback_count: feedbackCount,
        founding_reward_unlocked: foundingRewardUnlocked,
      })
      .eq('id', tester.id);
  }

  const stats = await computeIntegrationVotes(supabaseAdmin);

  return jsonResponse({
    ok: true,
    feedbackCount,
    foundingRewardUnlocked,
    rewardTarget: REWARD_TARGET,
    integrationVotes: stats.integrationVotes,
  });
}

async function handleRoofbidInterest(
  supabaseAdmin: SupabaseClient,
  body: Record<string, unknown>
): Promise<Response> {
  const email = normalizeEmail(body.email);
  if (email && !isValidEmail(email)) {
    return jsonResponse({ ok: false, error: 'Please enter a valid email address.' }, 400);
  }

  const companyName = clampString(body.companyName, 120);
  const website = clampString(body.website, 250);
  const testerToken = clampString(body.testerToken, 128);

  if (!email && !testerToken && !companyName && !website) {
    return jsonResponse(
      { ok: false, error: 'Enter your email or company website to request the RoofBid brief.' },
      400
    );
  }

  const tester = await resolveTester(supabaseAdmin, email, testerToken);

  if (tester) {
    const updatePayload: Record<string, unknown> = {
      interested_in_roofbid: true,
    };
    if (website) updatePayload.roofbid_company_website = website;
    if (companyName && !tester.shop_name) updatePayload.shop_name = companyName;

    const { error } = await supabaseAdmin
      .from('beta_testers')
      .update(updatePayload)
      .eq('id', tester.id);

    if (error) {
      return jsonResponse({ ok: false, error: 'Unable to update RoofBid interest.' }, 500);
    }
  } else if (email) {
    const { error } = await supabaseAdmin.from('beta_testers').upsert(
      {
        email,
        store_email: email,
        first_name: companyName || 'Roofing Owner',
        shop_name: companyName,
        primary_trade: 'roofing_exteriors',
        rig_count: '2_to_5',
        device_platform: 'both',
        interested_in_roofbid: true,
        roofbid_company_website: website,
      },
      { onConflict: 'email' }
    );

    if (error) {
      return jsonResponse({ ok: false, error: 'Unable to save RoofBid lead.' }, 500);
    }
  } else {
    const { error } = await supabaseAdmin.from('field_feedback').insert({
      tester_id: null,
      reporter_email: '',
      feedback_type: 'integration',
      area: 'roofbid_ai',
      severity: 'normal',
      title: 'RoofBid AI Founding Brief Request',
      details: [companyName ? `Company: ${companyName}` : '', website ? `Site: ${website}` : '']
        .filter(Boolean)
        .join(' | '),
      integrations: ['roofbid_ai'],
      device_info: '',
    });

    if (error) {
      return jsonResponse({ ok: false, error: 'Unable to log RoofBid lead.' }, 500);
    }
  }

  return jsonResponse({
    ok: true,
    url: ROOFBID_URL,
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !supabaseServiceKey) {
    return jsonResponse({ ok: false, error: 'server_misconfigured' }, 500);
  }

  const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

  if (req.method === 'GET') {
    const url = new URL(req.url);
    const action = url.searchParams.get('action') ?? 'public_summary';
    if (action !== 'public_summary') {
      return jsonResponse({ ok: false, error: 'unsupported_get_action' }, 400);
    }
    return await handlePublicSummary(supabaseAdmin);
  }

  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'method_not_allowed' }, 405);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  }

  const action = typeof body?.action === 'string' ? body.action : '';
  switch (action) {
    case 'public_summary':
      return await handlePublicSummary(supabaseAdmin);
    case 'signup':
      return await handleSignup(supabaseAdmin, body);
    case 'feedback':
      return await handleFeedback(supabaseAdmin, body);
    case 'roofbid_interest':
      return await handleRoofbidInterest(supabaseAdmin, body);
    default:
      return jsonResponse({ ok: false, error: 'unknown_action' }, 400);
  }
});
