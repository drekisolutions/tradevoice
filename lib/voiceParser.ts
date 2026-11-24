import type {
  LineItem,
  LineItemCategory,
  ParsedVoiceInvoice,
  SampleTradeNote,
} from './types.ts';

export const SAMPLE_TRADE_NOTES: SampleTradeNote[] = [
  {
    id: 'sample-plumber',
    trade: 'plumber',
    label: 'Plumber — Water Heater Valve',
    transcript:
      'Invoice for Mike Johnson 555-234-5678, 2.5 hours labor at $95 an hour, water heater valve $145, copper fittings 60 dollars, trip charge $65, net 15.',
  },
  {
    id: 'sample-electrician',
    trade: 'electrician',
    label: 'Electrician — Panel Breakers',
    transcript:
      'Bill Sarah Chen (555) 891-4420, 1 hour diagnostic at $85, 2 breakers at $35 each, 1.5 hrs @ 110/hr, service call $75, due on receipt.',
  },
  {
    id: 'sample-hvac',
    trade: 'hvac',
    label: 'HVAC — Capacitor & Tune-Up',
    transcript:
      'Client Tom Rivera 555-309-7712, 2 hours labor at $125 an hour, dual run capacitor $95, refrigerant recharge 140 dollars, trip charge $65, due in 7 days.',
  },
];

const FEE_KEYWORDS = [
  'trip charge',
  'trip fee',
  'trip',
  'service call',
  'callout',
  'call out',
  'call-out',
  'dispatch',
  'haul away',
  'haul',
  'disposal',
  'permit',
  'inspection fee',
  'emergency fee',
  'after hours',
  'fuel surcharge',
  'fee',
];

const LABOR_KEYWORDS = ['labor', 'diagnostic', 'troubleshooting', 'hours', 'hrs', 'hour', 'hr'];

const NON_PRICE_UNIT_AFTER = /^(?:gallon|gal|amp|amps|volt|volts|watt|watts|ft|feet|foot|inch|inches|mm|cm|awg|ton|tons|btu|psi|year|years|yr|yrs|day|days)\b/i;

const NAME_STOP_WORDS = new Set([
  'at',
  'on',
  'for',
  'with',
  'and',
  'plus',
  'due',
  'net',
  'replaced',
  'installed',
  'fixed',
  'repaired',
  'cleaned',
  'checked',
  'labor',
  'parts',
  'service',
  'trip',
  'diagnostic',
  'hour',
  'hours',
  'hr',
  'hrs',
]);

const MINOR_TITLE_WORDS = new Set(['and', 'or', 'of', 'the', 'in', 'on', 'at', 'to', 'for', 'a', 'an']);

function toTitleCase(input: string): string {
  const cleaned = input.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const words = cleaned.split(' ');
  return words
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (index > 0 && MINOR_TITLE_WORDS.has(lower)) {
        return lower;
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

function addDaysIso(baseDate: Date, days: number): string {
  const utc = Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth(), baseDate.getUTCDate() + days);
  return new Date(utc).toISOString().slice(0, 10);
}

function extractPhone(text: string): { phone: string; remaining: string } {
  // Prefer 10-digit North American format (with optional +1), then 7-digit formatted XXX-XXXX
  const tenDigitRegex = /(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}|\b(?:\+?1)?\d{10}\b/;
  const sevenDigitRegex = /\b\d{3}[-.\s]\d{4}\b/;

  const tenMatch = text.match(tenDigitRegex);
  if (tenMatch && tenMatch.index !== undefined) {
    const phone = tenMatch[0].trim();
    const remaining = (text.slice(0, tenMatch.index) + ' ' + text.slice(tenMatch.index + tenMatch[0].length))
      .replace(/\s+/g, ' ')
      .trim();
    return { phone, remaining };
  }

  const sevenMatch = text.match(sevenDigitRegex);
  if (sevenMatch && sevenMatch.index !== undefined) {
    const phone = sevenMatch[0].trim();
    const remaining = (text.slice(0, sevenMatch.index) + ' ' + text.slice(sevenMatch.index + sevenMatch[0].length))
      .replace(/\s+/g, ' ')
      .trim();
    return { phone, remaining };
  }

  return { phone: '', remaining: text };
}

function extractDueDays(text: string): { dueDays: number; hasExplicitTerm: boolean; remaining: string } {
  const patterns: Array<{ regex: RegExp; resolve: (m: RegExpMatchArray) => number }> = [
    {
      regex: /\b(?:due\s+(?:upon|on)\s+receipt|upon\s+receipt|due\s+today)\b/i,
      resolve: () => 0,
    },
    {
      regex: /\bnet[\s-]+(\d{1,3})\b/i,
      resolve: (m) => Number(m[1]),
    },
    {
      regex: /\b(?:due\s+in|within)\s+(\d{1,3})\s+days?\b/i,
      resolve: (m) => Number(m[1]),
    },
  ];

  for (const { regex, resolve } of patterns) {
    const match = text.match(regex);
    if (match && match.index !== undefined) {
      const rawDays = resolve(match);
      const dueDays = Number.isFinite(rawDays) ? Math.max(0, Math.min(365, rawDays)) : 7;
      const remaining = (text.slice(0, match.index) + ' ' + text.slice(match.index + match[0].length))
        .replace(/[\s,]+$/g, '')
        .replace(/\s*,\s*,/g, ',')
        .replace(/\s+/g, ' ')
        .trim();
      return { dueDays, hasExplicitTerm: true, remaining };
    }
  }

  return { dueDays: 7, hasExplicitTerm: false, remaining: text };
}

function cleanNameWords(candidate: string): string {
  const tokens = candidate
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const kept: string[] = [];
  for (const token of tokens) {
    const bare = token.replace(/[^a-zA-Z'-]/g, '');
    if (!bare) break;
    if (NAME_STOP_WORDS.has(bare.toLowerCase()) && kept.length > 0) {
      break;
    }
    if (NAME_STOP_WORDS.has(bare.toLowerCase()) && kept.length === 0) {
      return '';
    }
    if (/\d/.test(token)) break;
    kept.push(bare);
    if (kept.length >= 3) break;
  }
  return toTitleCase(kept.join(' '));
}

function extractClientName(text: string): { clientName: string; remaining: string } {
  const patterns: RegExp[] = [
    /\b(?:invoice\s+(?:for|to)|bill\s+to|bill|client(?:\s+is|:)?|customer(?:\s+is|:)?)\s+([A-Za-z][A-Za-z'-]+(?:\s+[A-Za-z][A-Za-z'-]+){0,2})/i,
    /\bfor\s+([A-Za-z][A-Za-z'-]+(?:\s+[A-Za-z][A-Za-z'-]+){0,2})(?=\s*(?:,|;|\n|\d|\$|$|\b(?:at|on|with|and|plus|due|net)\b))/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match.index !== undefined) {
      const candidate = cleanNameWords(match[1]);
      if (candidate) {
        const prefixLen = match[0].length - match[1].length;
        const consumedNameLength = candidate.split(' ').length;
        const matchedTokens = match[1].trim().split(/\s+/).slice(0, consumedNameLength).join(' ');
        const endIdx = match.index + prefixLen + matchedTokens.length;
        const remaining = (text.slice(0, match.index) + ' ' + text.slice(endIdx))
          .replace(/^[\s,;]+/, '')
          .replace(/\s*,\s*,/g, ',')
          .replace(/\s+/g, ' ')
          .trim();
        return { clientName: candidate, remaining };
      }
    }
  }

  return { clientName: '', remaining: text };
}

function classifyCategory(description: string, isHourly: boolean): LineItemCategory {
  const lower = description.toLowerCase();
  if (FEE_KEYWORDS.some((kw) => lower.includes(kw))) {
    return isHourly && lower.includes('diagnostic') ? 'labor' : 'fee';
  }
  if (isHourly || LABOR_KEYWORDS.some((kw) => lower.includes(kw))) {
    return 'labor';
  }
  return 'parts';
}

function splitIntoSegments(text: string): string[] {
  // Split on commas, semicolons, newlines, " plus ", or " and " when preceded by a price/rate token
  const rawSegments = text
    .split(/(?:[,;\n]+|\s+plus\s+|(?<=(?:\$\d+(?:\.\d{1,2})?|\b(?:dollars?|bucks?|\/hr|per\s+hour|an\s+hour|each|apiece)))\s+and\s+)/i)
    .map((s) => s.trim())
    .filter(Boolean);

  return rawSegments;
}

function parseAmountToCents(raw: string): number {
  const cleaned = raw.replace(/[$,]/g, '').trim();
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

function createLineItem(
  index: number,
  description: string,
  category: LineItemCategory,
  quantity: number,
  unitPriceCents: number
): LineItem {
  return {
    id: `item-${index + 1}`,
    description: toTitleCase(description),
    category,
    quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
    unit_price_cents: Math.max(0, Math.round(unitPriceCents)),
  };
}

function cleanDescriptionFragment(fragment: string): string {
  return fragment
    .replace(/\b(?:at|@|for|each|apiece|per\s+hour|an\s+hour|\/hr|dollars?|bucks?)\b/gi, ' ')
    .replace(/^[\s\-:,]+|[\s\-:,]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseSegment(segment: string, index: number): LineItem | null {
  const trimmed = segment.trim();
  if (!trimmed) return null;

  // 1. Hourly labor: e.g. "2.5 hours labor at $95 an hour", "3 hrs @ 110/hr", "1 hour diagnostic at $85"
  const hourlyRegex =
    /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)\b(.*?)(?:\s*(?:@|at|for)\s*|\s+)\$?(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s*(?:\/hr|per\s+hour|an\s+hour|(?:dollars?|bucks?)(?:\s+(?:an|per)\s+hour)?)?/i;
  const hourlyMatch = trimmed.match(hourlyRegex);
  if (hourlyMatch && hourlyMatch.index !== undefined) {
    const qty = Number(hourlyMatch[1]);
    const rateCents = parseAmountToCents(hourlyMatch[3]);
    const before = trimmed.slice(0, hourlyMatch.index).trim();
    const middle = hourlyMatch[2].trim();
    const after = trimmed.slice(hourlyMatch.index + hourlyMatch[0].length).trim();
    const rawDesc = [before, middle, after].filter(Boolean).join(' ');
    const desc = cleanDescriptionFragment(rawDesc) || 'Labor';
    const category = classifyCategory(desc, true);
    return createLineItem(index, desc, category, qty, rateCents);
  }

  // 2. Quantity x unit price: e.g. "2 breakers at $35 each", "3 filters @ $18"
  const qtyUnitRegex =
    /^(\d+(?:\.\d+)?)\s+([A-Za-z][A-Za-z0-9\s/-]{1,48}?)\s*(?:@|at|for)\s*\$?(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s*(?:dollars?|bucks?)?\s*(?:each|apiece|ea)?$/i;
  const qtyUnitMatch = trimmed.match(qtyUnitRegex);
  if (qtyUnitMatch) {
    const qty = Number(qtyUnitMatch[1]);
    const desc = cleanDescriptionFragment(qtyUnitMatch[2]) || 'Parts';
    const unitCents = parseAmountToCents(qtyUnitMatch[3]);
    const category = classifyCategory(desc, false);
    return createLineItem(index, desc, category, qty, unitCents);
  }

  // 3. Explicit dollar amount or "<amount> dollars/bucks": e.g. "water heater valve $145", "copper fittings 60 dollars", "$150"
  const explicitPriceRegex =
    /(?:\$(\d+(?:,\d{3})*(?:\.\d{1,2})?)|(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s*(?:dollars?|bucks?))\b/i;
  const explicitMatch = trimmed.match(explicitPriceRegex);
  if (explicitMatch && explicitMatch.index !== undefined) {
    const priceStr = explicitMatch[1] ?? explicitMatch[2];
    const cents = parseAmountToCents(priceStr);
    const before = trimmed.slice(0, explicitMatch.index).trim();
    const after = trimmed.slice(explicitMatch.index + explicitMatch[0].length).trim();
    const rawDesc = [before, after].filter(Boolean).join(' ');
    const desc = cleanDescriptionFragment(rawDesc) || 'Service / Job Charge';
    const category = classifyCategory(desc, false);
    return createLineItem(index, desc, category, 1, cents);
  }

  // 4. Trailing bare number after words: e.g. "haul away 50", "copper valve 68"
  const trailingNumberRegex = /^([A-Za-z][A-Za-z0-9\s/-]{1,60}?)\s+(?:for\s+|at\s+)?(\d+(?:\.\d{1,2})?)$/;
  const trailingMatch = trimmed.match(trailingNumberRegex);
  if (trailingMatch) {
    const descText = cleanDescriptionFragment(trailingMatch[1]);
    const numVal = Number(trailingMatch[2]);
    if (descText && Number.isFinite(numVal) && !NON_PRICE_UNIT_AFTER.test(trailingMatch[2])) {
      const cents = Math.round(numVal * 100);
      const category = classifyCategory(descText, false);
      return createLineItem(index, descText, category, 1, cents);
    }
  }

  return null;
}

export function parseVoiceInvoiceLocal(transcript: string, now: Date = new Date()): ParsedVoiceInvoice {
  const rawTranscript = transcript.trim();
  if (!rawTranscript) {
    return {
      clientName: '',
      clientPhone: '',
      lineItems: [],
      dueDays: 7,
      dueDate: addDaysIso(now, 7),
      notes: '',
      rawTranscript: '',
      confidence: 0,
      parseSource: 'local-regex',
    };
  }

  const { phone, remaining: afterPhone } = extractPhone(rawTranscript);
  const { dueDays, hasExplicitTerm, remaining: afterDue } = extractDueDays(afterPhone);
  const { clientName, remaining: afterClient } = extractClientName(afterDue);

  const segments = splitIntoSegments(afterClient);
  const lineItems: LineItem[] = [];
  const unmatchedNotes: string[] = [];

  for (const segment of segments) {
    const parsed = parseSegment(segment, lineItems.length);
    if (parsed) {
      lineItems.push(parsed);
    } else {
      const cleaned = segment.replace(/^[\s,.;-]+|[\s,.;-]+$/g, '').trim();
      if (cleaned) {
        unmatchedNotes.push(cleaned);
      }
    }
  }

  // Fallback if no priced items were extracted from a non-empty transcript
  if (lineItems.length === 0) {
    const fallbackDesc =
      cleanDescriptionFragment(afterClient) || cleanDescriptionFragment(rawTranscript) || 'General Trade Service';
    lineItems.push(createLineItem(0, fallbackDesc, classifyCategory(fallbackDesc, false), 1, 0));
  }

  const pricedCount = lineItems.filter((item) => item.unit_price_cents > 0).length;
  let confidence = 0.3;
  if (clientName) confidence += 0.2;
  if (phone) confidence += 0.1;
  if (pricedCount >= 1) confidence += 0.25;
  if (pricedCount >= 2 || hasExplicitTerm) confidence += 0.1;
  confidence = Math.min(0.98, Math.round(confidence * 100) / 100);

  return {
    clientName,
    clientPhone: phone,
    lineItems,
    dueDays,
    dueDate: addDaysIso(now, dueDays),
    notes: unmatchedNotes.join('; '),
    rawTranscript,
    confidence,
    parseSource: 'local-regex',
  };
}
