export type TradeCategory =
  | 'plumber'
  | 'electrician'
  | 'hvac'
  | 'handyman'
  | 'mechanic'
  | 'landscaper'
  | 'general';

export type InvoiceStatus = 'draft' | 'sent' | 'paid';

export type LineItemCategory = 'labor' | 'parts' | 'fee';

export type ParseSource =
  | 'local-regex'
  | 'offline_regex'
  | 'ai_edge'
  | 'manual'
  | 'sample';

export type PlanTier = 'free' | 'premium';

export type PlanSource = 'revenuecat' | 'tester_grant' | 'admin';

export const FREE_INVOICE_LIMIT = 2;

export interface LineItem {
  id: string;
  description: string;
  category: LineItemCategory;
  quantity: number;
  unit_price_cents: number;
}

export type InvoiceLineItem = LineItem;

export interface Invoice {
  id: string;
  user_id: string;
  invoice_number: string;
  status: InvoiceStatus;
  client_name: string;
  client_phone: string;
  client_email?: string | null;
  job_summary: string;
  line_items: LineItem[];
  subtotal_cents: number;
  tax_rate_percent: number;
  tax_cents: number;
  total_cents: number;
  due_date: string; // YYYY-MM-DD
  sent_at?: string | null;
  paid_at?: string | null;
  parse_source: ParseSource;
  created_at: string;
  updated_at: string;
}

export interface UserProfile {
  id: string;
  plan: PlanTier;
  invoices_created_count: number;
  plan_expires_at?: string | null;
  plan_source?: PlanSource | null;
  created_at: string;
  updated_at: string;
}

export interface BusinessProfile {
  id: string;
  user_id: string;
  trade_name: string;
  owner_name: string;
  phone: string;
  email: string;
  trade_category: TradeCategory;
  tax_rate_percent: number;
  invoice_prefix: string;
  next_invoice_number: number;
  payment_link_url: string;
  invoices_created_count?: number;
  created_at: string;
  updated_at: string;
}

export type RecoveryChannel = 'sms' | 'whatsapp';
export type LeadLogStatus = 'sent' | 'booked' | 'archived';

export interface LeadTemplate {
  id: string;
  user_id: string;
  title: string;
  body_template: string;
  channel_preference: RecoveryChannel;
  is_default: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface LeadRecoveryLog {
  id: string;
  user_id: string;
  template_id?: string | null;
  template_title: string;
  prospect_name: string;
  prospect_phone: string;
  channel: RecoveryChannel;
  message_sent: string;
  status: LeadLogStatus;
  created_at: string;
}

export interface ParsedVoiceInvoice {
  clientName: string;
  clientPhone: string;
  lineItems: LineItem[];
  dueDays: number;
  dueDate: string; // YYYY-MM-DD
  notes: string;
  rawTranscript: string;
  confidence: number;
  parseSource: ParseSource;
}

export interface InvoiceTotals {
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
}

export interface LedgerSummary {
  paidCents: number;
  unpaidCents: number;
  overdueCents: number;
  paidCount: number;
  unpaidCount: number;
  overdueCount: number;
}

export interface SampleTradeNote {
  id: string;
  trade: TradeCategory;
  label: string;
  transcript: string;
}
