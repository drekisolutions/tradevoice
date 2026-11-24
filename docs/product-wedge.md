# TradeVoice — Product & Competitive Wedge Brief

**App Name:** TradeVoice  
**Package / Bundle ID:** `com.drekisolutions.tradevoice`  
**Company:** Dreki Solutions LLC  
**Platform:** Android-first (Expo React Native + Supabase + RevenueCat Google Play Billing + Vercel web companion)  
**Target User:** Solo owner-operator tradespeople (plumbers, electricians, handymen, HVAC techs, mobile mechanics, landscapers).

---

## 1. Core Product Promise

> **Speak the job from the truck cab -> edit & verify the clean itemized PDF -> text or WhatsApp it to the homeowner in under 20 seconds.**  
> Plus **1-tap Missed-Call SMS/WhatsApp lead recovery** so a solo operator under a sink or up a ladder never loses an emergency job to the next listing on Google.

---

## 2. 2026 Competitive Landscape & Exact User Complaints

Research across Google Play reviews, Trustpilot, Capterra, Software Advice, G2, and contractor threads (`r/Plumbing`, `r/Contractor`) highlights six dominant competitors and the exact friction points solo tradespeople complain about:

| Competitor | 2026 Pricing Reality | Verified Solo Operator Complaints |
| :--- | :--- | :--- |
| **Jobber** | Core solo plan **$29/mo** (annual) / **$49/mo** (monthly); Connect **$99–$199/mo**; Grow **$199–$699/mo** (+$29/mo per extra seat). | **Pricing bloat & feature gating:** Two-way texting, automated SMS reminders, and AI receptionist workflows are locked behind higher tiers or add-ons. Overkill multi-truck dispatch/routing UI for a 1-person rig. Sync lags between desktop dashboard and mobile app in basements/crawlspaces. |
| **Housecall Pro** | Basic solo **$59/mo** (annual) / **$79/mo** (monthly); Essentials **$149–$189/mo**; MAX **$299–$329/mo**; call-tracking add-on **+$45/mo**. | **Aggressive upselling & UI noise:** Vital automations are gated behind steep tier jumps. Heavy marketing/postcard/review clutter slows down the basic "finish job -> bill customer" loop. Support bottlenecks on lower plans. |
| **Joist** | **$8–$15/mo** baseline (higher tiers/add-ons extra). | **Too rigid & no lead recovery:** Lacks missed-call recovery and follow-up workflows; frustrating Stripe/card-processor friction; legacy formatting and client-sorting bugs; user fears over subscription lapses blocking access to past estimates/invoices. |
| **Invoice Simple** | Free tier capped at **~3 invoices/mo** (no reminders); Essentials from **$6.99/mo+**, scaling past **$100–$200+/yr** on upper tiers. | **Subscription creep & difficult cancellation:** Frequent complaints about sudden price hikes and surprise auto-renewals. Generic freelancer forms require slow thumb-typing on a phone screen; zero trade-specific voice dictation or missed-call text-back. |
| **Invoice2go (BILL)** | Starter **~$6–$8/mo** (annual), higher tiers for volume/accounting sync. | **Broken offline reliability & typing lag:** Deeply cloud-tethered; working in concrete basements, crawlspaces, or rural areas with zero signal triggers endless loading spinners and `"offline document"` sync errors. Multi-menu navigation and sluggish line-item keystrokes in the driveway. |
| **Workiz** | Quote-only sales (**~$225–$325/mo** est. small teams) + **$100–$200+/mo** for "Genius" AI & phone add-ons. | **Enterprise cost & lock-in:** Priced far above solo owner-operators. Mobile app freezing/crashing during field multitasking; painful number-porting and cancellation friction when leaving their VoIP system. |
| **Standalone Missed-Call Apps** (e.g., Toolbench, BridgeUP) | **~$49/mo** flat just for text-back. | **Single-purpose tax:** Solves missed calls while you're on a ladder, but forces you to pay for yet another app alongside invoicing. |

### The 5 Unserved Pain Points We Attack
1. **Slow, Tiny Thumb-Typed Forms:** Standing in a customer's driveway or hot truck cab tapping 12 small inputs to type `"Water heater labor + copper fittings"` causes billing delays until Sunday night (and forgotten billable parts).
2. **Zero-Signal Basement Failures:** Cloud-first apps spin endlessly or lose drafts when cellular bars drop inside mechanical rooms and rural job sites.
3. **FSM Seat & Tier Bloat:** Solo tradespeople refuse to pay **$49–$79/mo+** (Jobber/Housecall Pro) or **$225+/mo** (Workiz) for fleet dispatchers they don't have.
4. **Clunky Mobile PDFs:** Desktop-first templates break on mobile screens or hide simple SMS/WhatsApp sharing behind email-only flows.
5. **Missed-Call Revenue Leaks:** Missing 1 emergency call while soldering a pipe loses a $350+ job in 60 seconds — yet standalone text-back costs $49/mo extra.

---

## 3. Razor-Sharp Competitive Wedge

**Positioning:** *The zero-typing, offline-first Truck-Cab Invoicer + Missed-Call Lead Saver built strictly for 1-truck tradespeople.*

1. **Truck-Cab Voice-to-PDF in <20 Seconds:** Tap one oversized mic button, speak the job in plain trade English (*"Replaced 50-gallon gas water heater for John Miller 555-0192, 2 hours labor at 145, copper flex lines and ball valve 68 bucks, haul away 50"*), verify the live itemized card, and fire the PDF over WhatsApp or SMS.
2. **Basement-Proof Offline First:** Local persistence + a **deterministic offline regex/rule parser** runs instantaneously with zero internet. When signal returns, the Supabase Edge Function (`parse-voice-invoice`) optionally refines complex transcripts and syncs encrypted records via RLS.
3. **1-Tap Missed-Call Recovery Included:** Editable trade-specific SMS/WhatsApp templates (`{owner_name}`, `{trade_name}`, `{eta}`, `{payment_link}`) launch the homeowner's native text thread in one tap and log the saved lead — no VoIP porting, no $49/mo standalone subscription.
4. **Honest Solo Pricing ($129/yr w/ 3-day trial or $14.99/mo):** Undercuts Housecall Pro Basic ($59–$79/mo) and Jobber Core ($29–$49/mo) while combining voice invoicing + PDF sharing + missed-call recovery in one focused Google Play subscription.

---

## 4. Monetization & 1:1 Free vs. `premium` Feature Matrix

- **RevenueCat Configuration (Google Play Billing only — no Stripe on native Android):**
  - **Entitlement:** `premium`
  - **Offering:** `default`
  - **Packages:**
    - `$rc_annual` — **$129.00 / year** with **3-day free trial** (primary highlighted option)
    - `$rc_monthly` — **$14.99 / month**
- **Hard Paywall Trigger:** Users get **2 complete free invoices** (`invoices_created_count < 2`) to experience the full voice -> edit -> PDF -> SMS/WhatsApp workflow. Attempting to create invoice **#3** (or tapping a locked `premium` tool) routes directly to `app/upgrade.tsx`.  
  *(Anti-exploit guard: `invoices_created_count` increments on creation and does not decrement if an invoice is deleted, ensuring the 2-invoice trial cannot be reset infinitely.)*

### 1:1 Implemented Feature Matrix (Zero Vaporware / Anti-Slop Compliant)

Every bullet below maps directly to a real implemented screen, local module, or Supabase Edge Function:

| Capability | Free (First 2 Invoices) | `premium` ($129/yr w/ 3-day trial or $14.99/mo) | Mapped Screen / Module |
| :--- | :--- | :--- | :--- |
| **Voice-to-Invoice Creation** | Up to **2 created invoices** (full Mic capture, **"Try Sample Note"** demo, deterministic offline parser & online AI parser) | **Unlimited invoices** created & stored | `app/(tabs)/index.tsx` + `lib/voiceParser.ts` + `parse-voice-invoice` Edge Function |
| **Live Draft Editor & Clean PDF Export** | Full itemized editor, tax %, auto `#YYYY-NNN` numbering, clean PDF generation, **SMS & WhatsApp share** | **Unlimited** PDF generations & shares | `app/(tabs)/index.tsx` + `lib/pdf.ts` (`expo-print` + `expo-sharing`) |
| **Invoices Ledger & Status Flow** | Live **Paid / Unpaid / Overdue** totals from persisted rows + 1-tap `Draft -> Sent -> Paid` transitions | **Unlimited** invoice history + **1-tap Payment Reminder SMS/WhatsApp** from any Unpaid/Overdue row | `app/(tabs)/invoices.tsx` + `app/invoice/[id].tsx` |
| **Missed-Call Lead Recovery** | **1-tap launch** on 3 built-in default trade reply templates (SMS/WhatsApp) | **Custom editable field templates** with dynamic variables + **persistent Lead-Save History log** (`Sent -> Booked`) | `app/(tabs)/leads.tsx` |
| **Business Profile & Payment Link** | Full setup (Trade Name, Owner Name, Phone, Email, Tax %, Prefix, Payment Link URL printed on PDFs) | Included + **Cloud Sync & Backup** across reinstalls via Supabase RLS | `app/(tabs)/settings.tsx` + Supabase Postgres |
| **Account & Billing Controls** | Legal `/privacy` & `/terms`, in-app `delete-account`, Restore Purchases | Priority support via email + instant Google Play entitlement restore | `app/(tabs)/settings.tsx` + `app/upgrade.tsx` + `delete-account` Edge Function |

> **Anti-Slop Rule Check:** No fake `"14 hours saved/week"` banners, no `"AI Business Coach"` claims, no synthetic KPI sparklines, no unimplemented auto-dialer/carrier-intercept claims. Missed-call recovery is explicitly positioned and built as **1-tap SMS/WhatsApp quick-reply templates + lead-save logging** (100% Android Play-policy compliant without invasive `READ_CALL_LOG` / `SEND_SMS` background permissions).

---

## 5. Exact Screen & Data Contract

### 5.1 Screen & Route Map (Expo Router)

| Route | Screen Title | Purpose & Core Interactions |
| :--- | :--- | :--- |
| `app/onboarding.tsx` | **First-Run Onboarding** | 3-step focused setup: (1) Value promise (*Voice -> PDF -> Text in <20s*), (2) Quick Business Profile setup (Trade Name, Owner Name, Trade Category, Tax %), (3) Start 2 Free Invoices or preview `premium` 3-day trial. |
| `app/(tabs)/index.tsx` | **Truck-Cab Mic** | **Hero Screen.** Giant `>=64dp` tactile voice record button with real live mic capture (`expo-audio` / speech-to-text or audio-to-Edge-Function transcription + editable transcript box), **"Try Sample Note"** button (loads a realistic trade job note for instant testing), **"Parse to Invoice"** trigger (online `parse-voice-invoice` with automatic offline regex fallback + honest badge `Offline Parser` / `AI Parsed`), live editable itemized invoice draft card (Client Name, Phone, Line Items with Qty/Unit Price/Category, Tax %, Due Date), and primary **"Generate PDF & Share"** (WhatsApp / SMS / System Share). |
| `app/(tabs)/invoices.tsx` | **Invoices Ledger** | Top summary strip displaying **strictly live-computed totals** from persisted invoices: **Paid**, **Unpaid**, and **Overdue** (`status === 'sent' && due_date < today`). Filter chips (`All`, `Draft`, `Unpaid`, `Overdue`, `Paid`). Each row supports 1-tap status advancement (`Draft -> Sent -> Paid`), opening PDF/detail view (`app/invoice/[id].tsx`), and **1-tap Payment Reminder** (SMS/WhatsApp pre-filled with invoice `#`, total, and Payment Link URL — gated to `premium` after trial). Honest empty state with CTA to Truck-Cab Mic when `invoices.length === 0`. |
| `app/invoice/[id].tsx` | **Invoice Detail & PDF Preview** | Full itemized breakdown, edit draft fields, regenerate PDF, share via SMS/WhatsApp, transition status (`Draft -> Sent -> Paid`), or send Payment Reminder. |
| `app/(tabs)/leads.tsx` | **Missed-Call & Lead Recovery** | **Quick-Reply Deck:** Pre-built trade templates (e.g., *"On a Ladder / Under a Sink"*, *"Driving Between Jobs"*, *"After-Hours Emergency Callback"*) + `+ New Custom Template` (`premium`). Variables auto-interpolate from Business Profile (`{owner_name}`, `{trade_name}`, `{payment_link}`). **1-Tap Launch:** Enter/paste caller name & phone (optional quick input) -> tap **Text SMS** or **WhatsApp** -> opens native app pre-filled AND logs entry into **Saved Leads History** (`Sent` -> 1-tap mark `Booked` or `Archived`). Honest empty state when zero leads logged. |
| `app/(tabs)/settings.tsx` | **Business Profile & Settings** | Editable Business Profile form: **Trade Name**, **Owner Name**, **Phone**, **Email**, **Trade Category**, **Tax Rate %**, **Invoice Prefix** (default `2026`), **Next Invoice Number** (auto-increments `#2026-001`, `#2026-002`...), and **Payment Link URL** (e.g., Venmo/Zelle/Square/PayPal link printed cleanly on PDF & reminder texts). Includes Subscription status badge + **"Upgrade to Pro"** / **"Manage Subscription"**, **"Restore Purchases"**, links to `/privacy` and `/terms`, Sign Out, and **"Delete Account"** (`lib/confirm.ts` -> `delete-account` Edge Function). |
| `app/upgrade.tsx` | **Hard Paywall Modal** | Triggered when `invoices_created_count >= 2 && !isPremium` (or tapping locked Pro features). Displays exact 1:1 `premium` checklist, `$rc_annual` ($129/yr w/ 3-day free trial, `"Best Value — Save 28%"`) and `$rc_monthly` ($14.99/mo), primary **Start 3-Day Free Trial / Subscribe**, **Restore Purchases**, and `/privacy` + `/terms` links. |
| `app/privacy.tsx` & `app/terms.tsx` | **Legal Pages** | Minimal static/web-friendly legal documents for both in-app viewing and Vercel production hosting (`/privacy`, `/terms`). |

---

### 5.2 TypeScript & Supabase Data Schema

All tables live in Supabase Postgres with Row-Level Security (`auth.uid() = user_id` — zero self-referencing `SELECT` policies to prevent `42P17` recursion) AND mirror to local device storage (`AsyncStorage` / `expo-sqlite`) for instant offline read/write + background sync.

#### 1. `business_profiles`
```ts
export type TradeCategory =
  | 'plumber'
  | 'electrician'
  | 'hvac'
  | 'handyman'
  | 'mechanic'
  | 'landscaper'
  | 'general';

export interface BusinessProfile {
  id: string;                     // uuid (PK)
  user_id: string;                // uuid (FK -> auth.users.id, unique)
  trade_name: string;             // e.g. "Miller Plumbing & Drain"
  owner_name: string;             // e.g. "Dave Miller"
  phone: string;                  // e.g. "(555) 234-5678"
  email: string;
  trade_category: TradeCategory;
  tax_rate_percent: number;       // e.g. 8.25 (0..25)
  invoice_prefix: string;         // e.g. "2026"
  next_invoice_number: number;    // integer >= 1, formats as `#${prefix}-${String(n).padStart(3, '0')}`
  payment_link_url: string;       // optional URL printed on PDF + reminder SMS
  invoices_created_count: number; // monotonic counter for 2-free-invoice gate
  created_at: string;             // ISO timestamp
  updated_at: string;             // ISO timestamp
}
```

#### 2. `invoices`
```ts
export type InvoiceStatus = 'draft' | 'sent' | 'paid';
export type LineItemCategory = 'labor' | 'parts' | 'fee';
export type ParseSource = 'offline_regex' | 'ai_edge' | 'manual' | 'sample';

export interface InvoiceLineItem {
  id: string;
  description: string;
  category: LineItemCategory;
  quantity: number;               // e.g. 2 (hours) or 1 (part)
  unit_price_cents: number;       // integer cents (avoids floating-point drift)
}

export interface Invoice {
  id: string;                     // uuid (PK)
  user_id: string;                // uuid (FK -> auth.users.id)
  invoice_number: string;         // e.g. "#2026-001"
  status: InvoiceStatus;          // 'draft' | 'sent' | 'paid'
  client_name: string;
  client_phone: string;
  client_email?: string | null;
  job_summary: string;            // raw spoken transcript or typed note
  line_items: InvoiceLineItem[];  // JSONB array
  subtotal_cents: number;
  tax_rate_percent: number;
  tax_cents: number;
  total_cents: number;
  due_date: string;               // YYYY-MM-DD (default: created_at + 7 days)
  sent_at?: string | null;
  paid_at?: string | null;
  parse_source: ParseSource;
  created_at: string;
  updated_at: string;
}
```

**Strict Ledger Computation Rules (`lib/ledger.ts`):**
- `isOverdue(inv, todayIso)`: `inv.status === 'sent' && inv.due_date < todayIso`
- `paidTotalCents`: sum of `total_cents` where `status === 'paid'`
- `overdueTotalCents`: sum of `total_cents` where `isOverdue(inv, todayIso)`
- `unpaidTotalCents`: sum of `total_cents` where `status === 'draft' || status === 'sent'` (includes Overdue, with Overdue broken out clearly in its own summary card/pill so numbers always reconcile cleanly)

#### 3. `lead_templates` & `lead_recovery_logs`
```ts
export type RecoveryChannel = 'sms' | 'whatsapp';
export type LeadLogStatus = 'sent' | 'booked' | 'archived';

export interface LeadTemplate {
  id: string;
  user_id: string;
  title: string;                  // e.g. "Under a Sink / On a Ladder"
  body_template: string;          // e.g. "Hey, sorry I missed your call — {owner_name} at {trade_name} here..."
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
```

---

### 5.3 Voice-to-Invoice Parsing Contract (`lib/voiceParser.ts` & Edge Function)

1. **Input:** Raw spoken/typed transcript string (plus optional audio upload if transcribed via Edge Function, or native speech recognition / typed note + **"Try Sample Note"** preset).
2. **Deterministic Offline Parser (always available, zero network required):**
   - **Client Name & Phone:** Matches US/North American phone patterns (`(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}`) and `"for <Name>"` / `"client <Name>"` phrases.
   - **Labor Extraction:** Matches patterns like `2 hours at $145`, `1.5 hrs @ 120/hr`, `3 hours labor $95` -> `{ category: 'labor', quantity, unit_price_cents }`.
   - **Parts & Fees Extraction:** Splits clauses on commas / `"and"` / `"plus"` / newlines; extracts amounts (`$68`, `68 bucks`, `68 dollars`, `for 240`) and assigns `category: 'fee'` for keywords (`diagnostic`, `callout`, `service call`, `trip`, `haul`, `disposal`, `permit`) or `'parts'` otherwise.
   - **Safe Fallback:** If no numeric dollar amounts are parsed, creates 1 editable draft line item (`quantity: 1`, `unit_price_cents: 0`) populated with the cleaned job summary so the tradesperson is never blocked from editing and finishing.
3. **Online AI Parser (`supabase/functions/parse-voice-invoice`):**
   - Authenticated via Supabase JWT (`Authorization: Bearer <jwt>`), rate-limited per user, parses unstructured rambling job descriptions into the exact `{ client_name, client_phone, line_items[], notes }` JSON contract.
   - **Automatic Fallback:** On offline state, 429/5xx, or >4s timeout, silently falls back to `parseOfflineTranscript(text)` and tags `parse_source: 'offline_regex'`.

---

### 5.4 SMS & WhatsApp Deep-Link Contract (`lib/share.ts`)

- **Invoice PDF Sharing:** Generate clean printable HTML -> PDF via `expo-print` (`Print.printToFileAsync`), then launch native share sheet (`expo-sharing`) for PDF attachment OR open `sms:<phone>?body=...` / `https://wa.me/<digits>?text=...` with formatted invoice summary + `payment_link_url`.
- **Missed-Call & Payment Reminder Deep Links:**
  - SMS: `sms:${cleanPhone}${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(message)}`
  - WhatsApp: `https://wa.me/${e164Digits}?text=${encodeURIComponent(message)}`
  - Always sanitize phone numbers and gracefully handle missing phone numbers (open picker / blank recipient or prompt via `lib/confirm.ts` — never `Alert.alert`).

---

### 5.5 Privacy, Permissions & Store Compliance Notes

- **Android Permissions Needed:**
  - `android.permission.RECORD_AUDIO` (explicitly justified for the Truck-Cab Voice-to-Invoice mic button; prompt at mic tap, never on cold launch).
  - `com.android.vending.BILLING` (RevenueCat Google Play Billing).
  - **Explicitly Avoid:** `READ_CALL_LOG`, `PROCESS_OUTGOING_CALLS`, `SEND_SMS` background permissions — Google Play restricts these heavily and rejects apps that request them without being a default Phone/SMS handler. Our 1-tap `sms:` / `wa.me` launcher delivers the exact workflow with zero Play Store policy rejections.
- **Required Compliance Routes:**
  - In-app & Vercel-hosted `/privacy` and `/terms`.
  - In-app **"Delete Account"** in Settings invoking `supabase/functions/delete-account` (deletes `business_profiles`, `invoices`, `lead_templates`, `lead_recovery_logs`, and `auth.admin.deleteUser`).
