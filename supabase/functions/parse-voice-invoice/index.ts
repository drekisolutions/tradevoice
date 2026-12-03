import { createClient } from 'npm:@supabase/supabase-js@2';

const FREE_INVOICE_LIMIT = 2;
const DAILY_AI_LIMIT = 50;

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface StructuredLineItem {
  id: string;
  description: string;
  category: 'labor' | 'parts' | 'fee';
  quantity: number;
  unit_price_cents: number;
}

interface ParsedResult {
  clientName: string;
  clientPhone: string;
  lineItems: StructuredLineItem[];
  dueDays: number;
  notes: string;
  parseSource: 'ai_edge' | 'local-regex';
}

function isPremiumProfile(profile: {
  plan?: string | null;
  plan_expires_at?: string | null;
} | null): boolean {
  if (profile?.plan !== 'premium') return false;
  const rawExpiry = profile.plan_expires_at;
  if (typeof rawExpiry === 'string' && rawExpiry) {
    const expiresAt = Date.parse(rawExpiry);
    if (!Number.isNaN(expiresAt) && expiresAt <= Date.now()) return false;
  }
  return true;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function toTitleCase(input: string): string {
  return input
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function deterministicFallbackParse(transcript: string): ParsedResult {
  let working = transcript.trim();
  let clientPhone = '';
  const phoneMatch = working.match(
    /(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}|\b\d{3}[-.\s]\d{4}\b/
  );
  if (phoneMatch && phoneMatch.index !== undefined) {
    clientPhone = phoneMatch[0].trim();
    working = (working.slice(0, phoneMatch.index) + ' ' + working.slice(phoneMatch.index + phoneMatch[0].length))
      .replace(/\s+/g, ' ')
      .trim();
  }

  let dueDays = 7;
  const receiptMatch = working.match(/\b(?:due\s+(?:upon|on)\s+receipt|upon\s+receipt)\b/i);
  const netMatch = working.match(/\b(?:net[\s-]+(\d{1,3})|(?:due\s+in|within)\s+(\d{1,3})\s+days?)\b/i);
  if (receiptMatch && receiptMatch.index !== undefined) {
    dueDays = 0;
    working = (working.slice(0, receiptMatch.index) + ' ' + working.slice(receiptMatch.index + receiptMatch[0].length)).trim();
  } else if (netMatch && netMatch.index !== undefined) {
    dueDays = Math.max(0, Math.min(365, Number(netMatch[1] ?? netMatch[2]) || 7));
    working = (working.slice(0, netMatch.index) + ' ' + working.slice(netMatch.index + netMatch[0].length)).trim();
  }

  let clientName = '';
  const clientMatch = working.match(
    /\b(?:invoice\s+(?:for|to)|bill\s+to|bill|client(?:\s+is|:)?|for)\s+([A-Za-z][A-Za-z'-]+(?:\s+[A-Za-z][A-Za-z'-]+){0,2})/i
  );
  if (clientMatch && clientMatch.index !== undefined) {
    clientName = toTitleCase(clientMatch[1]);
    working = (working.slice(0, clientMatch.index) + ' ' + working.slice(clientMatch.index + clientMatch[0].length))
      .replace(/\s+/g, ' ')
      .trim();
  }

  const segments = working
    .split(/(?:[,;\n]+|\s+plus\s+|(?<=(?:\$\d+(?:\.\d{1,2})?|\b(?:dollars?|bucks?|\/hr|per\s+hour|an\s+hour|each)))\s+and\s+)/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const lineItems: StructuredLineItem[] = [];
  const notes: string[] = [];

  for (const seg of segments) {
    const hourly = seg.match(
      /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)\b(.*?)(?:\s*(?:@|at|for)\s*|\s+)\$?(\d+(?:\.\d{1,2})?)/i
    );
    if (hourly && hourly.index !== undefined) {
      const qty = Number(hourly[1]) || 1;
      const cents = Math.round((Number(hourly[3]) || 0) * 100);
      const desc = toTitleCase(
        (seg.slice(0, hourly.index) + ' ' + hourly[2]).replace(/\b(?:at|@|for|labor)\b/gi, ' ').trim() || 'Labor'
      );
      lineItems.push({
        id: `item-${lineItems.length + 1}`,
        description: desc,
        category: 'labor',
        quantity: qty,
        unit_price_cents: cents,
      });
      continue;
    }

    const price = seg.match(/(?:\$(\d+(?:\.\d{1,2})?)|(\d+(?:\.\d{1,2})?)\s*(?:dollars?|bucks?))\b/i);
    if (price && price.index !== undefined) {
      const cents = Math.round((Number(price[1] ?? price[2]) || 0) * 100);
      const desc = toTitleCase(
        (seg.slice(0, price.index) + ' ' + seg.slice(price.index + price[0].length))
          .replace(/\b(?:at|@|for|each)\b/gi, ' ')
          .trim() || 'Service Charge'
      );
      const lower = desc.toLowerCase();
      const category: 'labor' | 'parts' | 'fee' =
        lower.includes('trip') || lower.includes('service call') || lower.includes('fee') || lower.includes('haul')
          ? 'fee'
          : lower.includes('labor')
            ? 'labor'
            : 'parts';
      lineItems.push({
        id: `item-${lineItems.length + 1}`,
        description: desc,
        category,
        quantity: 1,
        unit_price_cents: cents,
      });
      continue;
    }

    notes.push(seg);
  }

  if (lineItems.length === 0) {
    lineItems.push({
      id: 'item-1',
      description: toTitleCase(working) || 'General Trade Service',
      category: 'labor',
      quantity: 1,
      unit_price_cents: 0,
    });
  }

  return {
    clientName,
    clientPhone,
    lineItems,
    dueDays,
    notes: notes.join('; '),
    parseSource: 'local-regex',
  };
}

function normalizeLlmPayload(raw: Record<string, unknown>, fallback: ParsedResult): ParsedResult {
  const clientName = typeof raw.clientName === 'string' ? raw.clientName.trim() : fallback.clientName;
  const clientPhone = typeof raw.clientPhone === 'string' ? raw.clientPhone.trim() : fallback.clientPhone;
  const dueDaysRaw = Number(raw.dueDays);
  const dueDays =
    Number.isFinite(dueDaysRaw) && dueDaysRaw >= 0 && dueDaysRaw <= 365
      ? Math.round(dueDaysRaw)
      : fallback.dueDays;
  const notes = typeof raw.notes === 'string' ? raw.notes.trim() : fallback.notes;

  const rawItems = Array.isArray(raw.lineItems) ? raw.lineItems : [];
  const lineItems: StructuredLineItem[] = rawItems
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item, idx) => {
      const cat = item.category;
      const category: 'labor' | 'parts' | 'fee' =
        cat === 'labor' || cat === 'parts' || cat === 'fee' ? cat : 'parts';
      const qtyRaw = Number(item.quantity);
      const centsRaw = Number(item.unit_price_cents);
      return {
        id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `item-${idx + 1}`,
        description:
          typeof item.description === 'string' && item.description.trim()
            ? item.description.trim()
            : 'Service Item',
        category,
        quantity: Number.isFinite(qtyRaw) && qtyRaw > 0 ? qtyRaw : 1,
        unit_price_cents: Number.isFinite(centsRaw) && centsRaw >= 0 ? Math.round(centsRaw) : 0,
      };
    });

  if (lineItems.length === 0) {
    return fallback;
  }

  return {
    clientName,
    clientPhone,
    lineItems,
    dueDays,
    notes,
    parseSource: 'ai_edge',
  };
}

async function callAnthropicParser(transcript: string, apiKey: string): Promise<Record<string, unknown> | null> {
  const model = Deno.env.get('ANTHROPIC_MODEL') || 'claude-haiku-4-5';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 600,
        temperature: 0,
        system:
          'Extract a tradesperson job invoice from the transcript into strict JSON only (no markdown): {"clientName": string, "clientPhone": string, "dueDays": number, "notes": string, "lineItems": [{"description": string, "category": "labor"|"parts"|"fee", "quantity": number, "unit_price_cents": number}]}. Default dueDays to 7 if unspecified.',
        messages: [{ role: 'user', content: transcript }],
      }),
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    const text = data?.content?.[0]?.text;
    if (typeof text !== 'string') return null;
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    return JSON.parse(jsonMatch[0]) as Record<string, unknown>;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function callGeminiParser(transcript: string, apiKey: string): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const resp = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `Extract a tradesperson job invoice from this transcript into strict JSON only (no markdown): {"clientName": string, "clientPhone": string, "dueDays": number, "notes": string, "lineItems": [{"description": string, "category": "labor"|"parts"|"fee", "quantity": number, "unit_price_cents": number}]}. Default dueDays to 7 if unspecified.\n\nTranscript: ${transcript}`,
              },
            ],
          },
        ],
        generationConfig: { responseMimeType: 'application/json', temperature: 0 },
      }),
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof text !== 'string') return null;
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    return JSON.parse(jsonMatch[0]) as Record<string, unknown>;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'method_not_allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResponse({ error: 'unauthorized' }, 401);
  }

  const supabaseUser = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
    error: authError,
  } = await supabaseUser.auth.getUser();

  if (authError || !user) {
    return jsonResponse({ error: 'unauthorized' }, 401);
  }

  const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

  // Server-side quota check (Free users limited to FREE_INVOICE_LIMIT)
  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('plan, invoices_created_count, plan_expires_at')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    return jsonResponse({ error: 'profile_lookup_failed' }, 500);
  }

  const plan = isPremiumProfile(profile) ? 'premium' : 'free';
  const invoicesCreatedCount = Number(profile?.invoices_created_count ?? 0);

  if (plan !== 'premium' && invoicesCreatedCount >= FREE_INVOICE_LIMIT) {
    return jsonResponse(
      {
        error: 'free_limit_reached',
        message: 'Free plan limit of 2 invoices reached. Upgrade to Premium for unlimited invoices.',
      },
      403
    );
  }

  // Per-user daily AI cap check (rolling 24h)
  const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count: dailyCount, error: usageCountError } = await supabaseAdmin
    .from('ai_usage_logs')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .gte('created_at', sinceIso);

  if (!usageCountError && (dailyCount ?? 0) >= DAILY_AI_LIMIT) {
    return jsonResponse(
      { error: 'daily_ai_limit_reached', message: 'Daily AI parsing limit reached.' },
      429
    );
  }

  let body: { transcript?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400);
  }

  const transcript = typeof body?.transcript === 'string' ? body.transcript.trim() : '';
  if (!transcript) {
    return jsonResponse({ error: 'missing_transcript' }, 400);
  }

  // Record usage attempt (best effort)
  await supabaseAdmin.from('ai_usage_logs').insert({
    user_id: user.id,
    endpoint: 'parse-voice-invoice',
  });

  const fallback = deterministicFallbackParse(transcript);

  const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')?.trim() ?? '';
  const geminiKey = Deno.env.get('GEMINI_API_KEY')?.trim() ?? '';

  let llmJson: Record<string, unknown> | null = null;
  if (anthropicKey) {
    llmJson = await callAnthropicParser(transcript, anthropicKey);
  } else if (geminiKey) {
    llmJson = await callGeminiParser(transcript, geminiKey);
  }

  const result = llmJson ? normalizeLlmPayload(llmJson, fallback) : fallback;
  return jsonResponse(result, 200);
});
