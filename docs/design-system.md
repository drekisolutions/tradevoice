# TradeVoice — Brand Identity & Anti-Slop Design System

> **Package:** `com.drekisolutions.tradevoice`  
> **Platform:** Android (Expo React Native + NativeWind / StyleSheet)  
> **Aesthetic Direction:** **Truck-Cab / Shop-Floor Industrial Craft**  
> **Target User:** Solo owner-operator tradespeople (plumbers, electricians, HVAC techs, handymen, mobile mechanics, landscapers) working in bright sunlight, tight crawlspaces, and dusty truck cabs—often one-handed or wearing work gloves.

---

## 1. Anti-Slop Craft Charter (Non-Negotiable Rules)

1. **Banned Clichés:** Never use generic `#0F172A` Tailwind slate, `#6366F1` / `#8B5CF6` purple-indigo SaaS gradients, glassmorphism blur cards, or bubbly `24dp` pill-everything layouts.
2. **No Fake Numbers or Vaporware:** Every metric on the Ledger or Cab screen is computed directly from persisted local/Supabase invoices. When zero invoices exist, show an honest **calibrating / empty ticket state**—never fake `"+14.2% this week"` KPI cards.
3. **No Stock Imagery & No Emoji Icons:** Never embed Unsplash/Pexels URLs or use emoji characters (`🔧`, `📄`, `🚀`) as UI icons. Use crisp, uniform-stroke `lucide-react-native` vector icons (`2px` stroke) and custom SVG/Canvas marks (monogram shop crest, acoustic VU bars, perforated receipt edge).
4. **Glove-First & Sunlight-First Ergonomics:**
   - Primary CTAs & Voice Trigger: **`>= 56dp` height** (`96dp` circular beacon for the Push-to-Talk Voice Mic).
   - List rows & Quick-Reply cards: **`>= 64dp` height**, minimum **`8dp` gap** between adjacent interactive targets.
   - All light-mode surfaces pair `#181614` Forged Cast-Iron ink against `#F5F3EE` Cab Concrete / `#FAF7F0` Work-Order Cream for **> 16:1 glare-proof legibility** under direct windshield sunlight.
5. **Cross-Platform Hygiene:**
   - Never call raw `Alert.alert(...)` (breaks silently on `react-native-web`); route confirmations through `lib/confirm.ts`.
   - Never wrap `TextInput` screens in `<Pressable onPress={Keyboard.dismiss}>` (steals input focus on Android/Web).
   - Always use `Pressable` with `android_ripple` and explicit `accessibilityRole` + `accessibilityLabel`—never legacy `TouchableOpacity`.

---

## 2. Brand Identity, Archetype & Voice

### 2.1 Brand Archetype
**"The Master Tradesperson's Radio & Work-Order Pad"**  
TradeVoice feels like a rugged piece of Milwaukee/DeWalt cab hardware paired with a crisp carbon-copy shop ticket. It respects the user's time, speaks plain English, and gets them paid before they pull out of the customer's driveway.

### 2.2 Voice & Tone Matrix
| Trait | Description | Do | Don't |
| :--- | :--- | :--- | :--- |
| **Cab-Direct** | Short, verb-first commands built for scanning at a red light. | `"Hold to speak job"` / `"Send PDF via Text"` | `"Leverage our AI-powered voice assistant to streamline billing!"` |
| **Shop-Floor Honest** | Real numbers, exact pricing, zero hype. | `"2 of 2 free invoices left"` / `"$129/yr after 3-day trial"` | `"Unlock unlimited superpowers!"` / `"+32% faster cashflow!"` |
| **Peer-Level Respect** | Written like a seasoned dispatcher, never condescending. | `"Parts & labor added — review total"` | `"Awesome job!! You crushed that invoice! 🎉"` |
| **Action-Oriented** | Clear status stamps and next steps. | `"SENT • 2:14 PM"` / `"TAP TO TEXT BACK"` | `"Pending asynchronous dispatch..."` |

### 2.3 Context-Adapted Microcopy
- **Voice Mic Idle:** `"Tap & speak: customer, work done, parts, hours"`
- **Voice Mic Listening:** `"Listening… name parts, labor & customer"`
- **Empty Invoices Ledger:** `"No work orders yet. Tap the orange mic to speak your first 20-second invoice."`
- **Missed-Call Deck:** `"Missed a call under a sink? Tap once to lock the lead."`
- **Hard Paywall Headline:** `"2 Free Invoices Used. Keep Billing From the Cab."`

---

## 3. Color Palette & WCAG 2.1 Verification

TradeVoice uses a **Three-Layer Token Architecture** (`Primitives → Semantic → Components`) implemented in `constants/theme.ts`.

### 3.1 Daylight Truck-Cab Surface Hierarchy (Default Light Mode)
Designed for high ambient brightness, dusty screens, and instant receipt readability:
- **Canvas (`cabConcrete`):** `#F5F3EE` — Warm shop-concrete background that eliminates harsh blue-white `#FFFFFF` glare.
- **Card (`ticketWhite`):** `#FFFFFF` — Elevated crisp action decks, settings rows, and input containers.
- **Paper Preview (`workOrderCream`):** `#FAF7F0` — Authentic manila/carbon-copy shop ticket surface reserved exclusively for the **Live Work-Order Invoice Card**, paired with perforated receipt edges.
- **Border (`galvanizedSteel`):** `#D6D1C7` (`1.5dp` structural borders) & `#C2BBB0` (`heavySteel` for pressed/focused/ticket dividers).

### 3.2 Glare-Shield / Cab Night Surface Hierarchy (Dark Mode & Voice Cab Header)
Used for dark theme and the high-contrast **Acoustic Voice Deck / Paywall Hero**:
- **Canvas (`forgedCarbon`):** `#141210` — Warm oil-rubbed carbon (never cold `#0F172A` slate).
- **Elevated Surface (`cabCharcoal`):** `#1C1917` — Primary cab console background.
- **Card (`gunmetalCard`):** `#262321` — Tactile dashboard card surface.
- **Elevated Control (`brushedSteel`):** `#302C28` — Pressed states, keypad keys, secondary buttons.

### 3.3 Signature Accent & Semantic Status Stamps
| Token | Hex | Role & Usage Rule |
| :--- | :--- | :--- |
| **Safety Signal Orange** | `#EA580C` | Primary voice mic beacon, large bold CTA fills (`>=18sp` bold or non-text icon rings), active tab bar indicator, waveform peak bars. |
| **Safety Orange Deep** | `#C2410C` | Small text links, inline badges with white text, pressed state on orange buttons (**`5.18:1`** AA compliant for normal text). |
| **High-Vis Amber-Orange** | `#F97316` | Dark-mode primary accent and high-glare button fills paired with `#181614` ink (**`6.44:1`**). |
| **Signal Orange Light** | `#FB923C` | Dark-mode inline text links and secondary accents on `#1C1917` (**`7.73:1`** AAA). |
| **Paid Stamp Green** | `#15803D` (Light) / `#4ADE80` (Dark) | `PAID` rubber-stamp status chip (always paired with `CheckCircle2` icon). |
| **Pending Brass Amber** | `#B45309` (Light) / `#FBBF24` (Dark) | `SENT / DUE` status chip and free-tier fuel warning (paired with `Clock` icon). |
| **Overdue Crimson** | `#B91C1C` (Light) / `#F87171` (Dark) | `OVERDUE` stamp, destructive delete actions, recording stop/error state (paired with `AlertTriangle` icon). |
| **Blueprint Blue** | `#0369A1` (Light) / `#38BDF8` (Dark) | `DRAFT` status badge and WhatsApp/SMS preview highlight (paired with `FileEdit` icon). |

### 3.4 Verified WCAG 2.1 Contrast Matrix
| Foreground / Background | Hex Pair | Ratio | WCAG Grade | Approved Usage |
| :--- | :--- | :--- | :--- | :--- |
| Cast-Iron Ink / Cab Concrete | `#181614` / `#F5F3EE` | **16.27:1** | AAA | All primary headlines & labels |
| Cast-Iron Ink / Ticket White | `#181614` / `#FFFFFF` | **18.05:1** | AAA | Card titles, form inputs |
| Cast-Iron Ink / Work-Order Cream | `#181614` / `#FAF7F0` | **16.87:1** | AAA | Invoice line items & totals |
| Muted Stone / Cab Concrete | `#57534E` / `#F5F3EE` | **6.88:1** | AA+ | Helper labels, timestamps |
| Muted Stone / Work-Order Cream | `#57534E` / `#FAF7F0` | **7.13:1** | AAA | Invoice metadata & subtotals |
| Safety Orange Deep / White | `#C2410C` / `#FFFFFF` | **5.18:1** | AA | Small orange text & white-on-orange badges |
| White / Safety Signal Orange | `#FFFFFF` / `#EA580C` | **3.56:1** | AA Large / UI | Large `>=18sp` bold CTA text & mic icon |
| Cast-Iron Ink / High-Vis Orange | `#181614` / `#F97316` | **6.44:1** | AA+ | High-glare dark-mode CTA buttons |
| Chalk White / Forged Carbon | `#FAF8F5` / `#141210` | **17.63:1** | AAA | Dark-mode primary canvas text |
| Chalk White / Gunmetal Card | `#FAF8F5` / `#262321` | **14.73:1** | AAA | Dark-mode card content |
| Brushed Zinc / Cab Charcoal | `#A8A29E` / `#1C1917` | **6.93:1** | AA+ | Dark-mode secondary labels |
| High-Vis Orange / Cab Charcoal | `#F97316` / `#1C1917` | **6.24:1** | AA+ | Dark-mode accent labels & icons |
| Paid Green / Work-Order Cream | `#15803D` / `#FAF7F0` | **4.69:1** | AA | `PAID` invoice stamp |
| Pending Brass / Ticket White | `#B45309` / `#FFFFFF` | **5.02:1** | AA | `SENT` invoice stamp |
| Overdue Crimson / Ticket White | `#B91C1C` / `#FFFFFF` | **6.47:1** | AA+ | `OVERDUE` stamp & destructive alerts |
| Blueprint Blue / Ticket White | `#0369A1` / `#FFFFFF` | **5.93:1** | AA+ | `DRAFT` status stamp |

---

## 4. Typography System

### 4.1 Font Families (Expo Google Fonts)
Install via `@expo-google-fonts/barlow-condensed`, `@expo-google-fonts/barlow`, and `@expo-google-fonts/jetbrains-mono`:
- **Display / Headers:** `BarlowCondensed_700Bold`, `BarlowCondensed_800ExtraBold` — Stamped shop-signage authority; packs punchy headlines onto narrow 360dp Android viewports without wrapping.
- **Body / UI Controls:** `Barlow_400Regular`, `Barlow_500Medium`, `Barlow_600SemiBold`, `Barlow_700Bold` — Wide open counters and unambiguous `1 / l / I` glyphs for daylight scanning.
- **Tabular Numerals / Ticket Codes:** `JetBrainsMono_500Medium`, `JetBrainsMono_700Bold` with `fontVariant: ['tabular-nums']` — Mandatory for **all currency totals (`$485.00`), invoice numbers (`INV-0042`), labor hours (`2.5 hrs`), tax percentages (`8.25%`), and phone numbers**.

### 4.2 Type Scale
| Role | Font Family | Size (sp) | Line Height | Letter Spacing | Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `displayHero` | `BarlowCondensed_800ExtraBold` | `36` | `40` | `-0.5` | Paywall hero, Onboarding headers |
| `screenTitle` | `BarlowCondensed_700Bold` | `28` | `32` | `-0.2` | Screen top headers, Invoice total highlight |
| `sectionTitle` | `BarlowCondensed_700Bold` | `20` | `24` | `0.4` | Uppercase tracked section headers |
| `cardTitle` | `Barlow_700Bold` | `18` | `24` | `0` | Customer name, Quick-reply deck title, CTA labels |
| `bodyLarge` | `Barlow_500Medium` | `16` | `24` | `0` | Line-item descriptions, template SMS body |
| `body` | `Barlow_400Regular` | `15` | `22` | `0` | Standard settings descriptions, transcript text |
| `label` | `Barlow_700Bold` | `13` | `18` | `0.6` | Uppercase form labels, status stamp text |
| `caption` | `Barlow_500Medium` | `12` | `16` | `0.2` | Helper hints, timestamps |
| `monoTotal` | `JetBrainsMono_700Bold` | `28` | `34` | `-0.5` | Invoice Grand Total (`tabular-nums`) |
| `monoFigure` | `JetBrainsMono_700Bold` | `16` | `22` | `0` | Line-item price, qty x rate (`tabular-nums`) |
| `monoBadge` | `JetBrainsMono_500Medium` | `12` | `16` | `0.5` | `INV-0042`, tax rate, timestamp codes |

---

## 5. Spatial Grid, Radii, Elevation & Touch Ergonomics

- **Base Grid:** Strict `4dp` / `8dp` rhythm (`xs: 4`, `sm: 8`, `md: 12`, `lg: 16`, `xl: 24`, `2xl: 32`, `3xl: 48`).
- **Screen Gutters:** `16dp` horizontal padding on phones (`< 600dp`), `24dp` on tablets/foldables, with `maxContentWidth: 640dp` centered.
- **Border Radii (Machined Chamfered Geometry):**
  - `none: 0` (Perforated ticket edge)
  - `xs: 4` (Status stamps, mono badges, waveform bars)
  - `sm: 8` (Input fields, secondary chips, invoice paper corners)
  - `md: 12` (Standard cards, primary CTA buttons, quick-reply tiles)
  - `lg: 16` (Modal sheets, paywall hero card)
  - `full: 9999` (Circular 96dp Voice Mic Beacon & pulse ring)
- **Tactile Borders & Elevation (No Blurry Neon Shadows):**
  - Light mode cards rely on `1.5dp` `#D6D1C7` galvanized borders + crisp low-offset drop shadow (`elevation: 2`).
  - Invoice Work-Order card uses a `2dp` `#181614` top/bottom rule or SVG serrated receipt border for unmistakable physical ticket contrast.
- **Gloved Touch Standards:**
  - `minInteractiveHeight: 56` (Primary buttons, inputs, segmented tabs)
  - `minCompactHitArea: 48` (Icon buttons with `hitSlop: { top: 8, bottom: 8, left: 8, right: 8 }`)
  - `voiceMicDiameter: 96` (With `120dp` outer acoustic pulse ring)
  - `minTargetGap: 8` (Prevents fat-finger/work-glove mis-taps)

---

## 6. Screen-by-Screen Visual Craft Specifications

### 6.1 Voice Mic Cab (`app/(tabs)/index.tsx`)
- **Purpose:** Sub-20-second voice-to-invoice capture from the truck driver's seat.
- **Visual Architecture:**
  - **Top Utility Strip (Dark Cab Charcoal `#1C1917` band or high-contrast header):** Shop name + honest **Free Ticket Fuel Gauge** (`"2 / 2 FREE LEFT"` with 2 physical segmented orange/charcoal indicator blocks—switches to `"PRO ACTIVE"` badge when subscribed).
  - **Live Transcript & Quick-Preset Tray:** Scrolling transcript box (`minHeight: 112dp`) showing spoken text in real time in `Barlow_500Medium 16sp`, or when idle, **3 single-tap Trade Presets** (`"Service Call"`, `"Diag + Parts"`, `"Emergency Rate"`) that pre-seed context if the cab is noisy.
  - **Signature Acoustic Beacon & VU-Meter (`96dp` circular CTA):**
    - Idle: Safety Signal Orange `#EA580C` circle with crisp `Mic` icon (`36dp` `#FFFFFF`), surrounded by a subtle machined concentric ring (`#D6D1C7` / `#302C28`).
    - Recording: Ring expands outward in sync with metering amplitude; **24 vertical acoustic VU-meter bars** animate smoothly (`4dp` wide, `4dp` gap) in `#EA580C` / `#F97316` with live `JetBrainsMono` elapsed timer (`00:14`).
    - Processing: Clean crisp status banner (`"Parsing labor & parts…"`) with deterministic progress bar—no bouncing emoji loaders.
  - **Manual & Sample Fallback Links:** `"Try Sample Note"` (instant zero-mic demo parse) and `"Or type line items manually →"` (`>=48dp` hit target) for loud basements/mechanical rooms.

### 6.2 Live Work-Order Invoice Card & Editor (`app/invoice/[id].tsx`)
- **Purpose:** Instant review, gloved editing, PDF generation, and SMS/WhatsApp dispatch.
- **Signature Visual Element — The Shop-Ticket Paper Surface (`#FAF7F0`):**
  - Rendered inside the Cab Concrete (`#F5F3EE`) viewport as a physical work-order sheet with a **custom SVG serrated/perforated top & bottom receipt edge** (`6dp` tooth pitch).
  - **Header Block:** Monospace `#2026-001` (`invoice_prefix` + `invoice_number`) tag + `DATE` on left; Shop Monogram Crest (2-letter `#1C1917` / `#EA580C` industrial stamp if no logo) + `trade_name` on right; **Rubber-Stamp Status Badge** (`DRAFT`, `SENT`, `PAID`, plus derived `OVERDUE` when `sent` & past `due_date`) tilted `-2deg` with `1.5dp` solid border and matching Lucide icon.
  - **Customer Strip:** `client_name` + Tap-to-Call / Tap-to-Text `client_phone` badge (`48dp+` tap target) + `job_summary`.
  - **Itemized Rows:** Each item shows Category tag (`LABOR` / `PARTS` / `FEE` in `JetBrainsMono 11sp` bordered badge), Description (`Barlow_600SemiBold 16sp`), `QTY × RATE` (`JetBrainsMono 14sp`), and Line Total (`JetBrainsMono_700Bold 16sp`). Tapping any row opens an oversized gloved-friendly bottom drawer (`56dp` `-` / `+` steppers and numeric keypad inputs).
  - **Totals Ledger:** Subtotal, Tax `%` (editable `tax_rate_percent`), optional `payment_link_url` QR/link block on PDF, and bold double-ruled **TOTAL DUE** in `JetBrainsMono_700Bold 28sp`.
  - **Sticky Bottom Action Dock (`safe-area` aware):**
    - Secondary (`flex: 1`, `56dp`): `"PDF Preview"` / `"Mark Paid"` (plus 1-tap `"Remind"` SMS/WhatsApp button when `sent`/`overdue` for `premium`)
    - Primary (`flex: 1.6`, `56dp`, `#EA580C`): `"Send Invoice"` (opens share sheet targeting `sms:` / `wa.me` / System Share with pre-filled message + PDF attachment).

### 6.3 Invoices Ledger (`app/(tabs)/invoices.tsx`)
- **Purpose:** Fast lookup of open, sent, and paid tickets without dashboard bloat.
- **Visual Architecture:**
  - **Search Bar (`56dp`):** `"Search client or #2026-..."` with instant clear button.
  - **Filter Rail (`48dp` chips):** `All`, `Draft`, `Sent`, `Paid`, `Overdue` (client-derived from `sent` + `due_date < today`) — active chip uses `#181614` fill with `#FFFFFF` text (light mode) or `#F97316` fill with `#181614` ink (dark mode).
  - **Honest Summary Strip (Computed Live Only):** Two crisp side-by-side ledger tiles: **Open / Unpaid** (sum of Sent + Overdue) and **Collected** (sum of Paid)—if `$0.00`, displays `$0.00` honestly with zero fabricated trend arrows.
  - **Ticket Rows (`>= 72dp` height, `12dp` gap):** Left `4dp` vertical status bar + `#2026-001` mono code + `client_name` + Date + `parse_source` pill; Right-aligned `JetBrainsMono_700Bold` amount + bordered Status Stamp + 1-tap `"Remind"` action on Unpaid/Overdue rows (`premium`).
  - **Empty State:** Crisp SVG clipboard-and-mic line illustration + `"No invoices match"` / `"Speak your first job from the Mic tab"` + `56dp` CTA button.

### 6.4 Missed-Call Quick-Reply & Lead Log (`app/(tabs)/leads.tsx`)
- **Purpose:** 2-tap lead recovery via `sms:` / `wa.me` links (no restricted `READ_CALL_LOG` / `SEND_SMS` permissions) plus persistent Lead-Save History (`lead_recovery_logs`).
- **Visual Architecture:**
  - **Recipient Bar (`56dp`):** `prospect_phone` input + quick-paste button (`"Paste #"`), plus optional `prospect_name` field so templates personalize cleanly without forcing typing.
  - **3 Default High-Contrast Scenario Cards (`8dp`–`12dp` spacing, Free + Pro):**
    1. **On Another Job** (`Wrench` icon)
    2. **Driving — Back in 20m** (`Truck` icon)
    3. **After-Hours / Tomorrow AM** (`Clock` icon)
  - **Card Anatomy:** Condensed uppercase header + template preview with dynamic `{owner_name}`, `{trade_name}`, `{payment_link}`, `{eta}` tokens in `#FAF7F0` inset quote box + **2 oversized `56dp` side-by-side launch buttons**:
    - **Text (SMS)** (`#181614` dark steel button)
    - **WhatsApp** (`#15803D` high-contrast green button)
  - **Custom Templates & Lead-Save History (`premium`):** `"Add Custom Template"` button (`56dp`) + chronological `lead_recovery_logs` list with `Sent -> Booked -> Archived` status chips.

### 6.5 Business Settings (`app/(tabs)/settings.tsx`)
- **Purpose:** Configure invoice identity, tax/payment defaults, subscription status, cloud backup, and Play-compliant account deletion.
- **Visual Architecture:**
  - **Shop Identity Card:** Auto-generated **2-Letter Industrial Stamp Crest** (e.g., `"MR"` for Miller Roofing) + `trade_name` + `owner_name` + `trade_category` badge + `phone` / `email`.
  - **Billing Defaults Group:** `invoice_prefix` (`#2026-`), `next_invoice_number`, `tax_rate_percent` (`8.25%`), and `payment_link_url` (Venmo/Square/Stripe link printed onto invoice PDFs).
  - **Subscription Row:** Shows `"Free Plan (X/2 Invoices Used)"` (monotonic `invoices_created_count`) with `"Upgrade to Pro"` CTA, or `"TradeVoice Pro • Active"` with `"Manage in Google Play"` + `"Restore Purchases"`.
  - **Data & Account Zone:** Supabase RLS cloud backup status, Privacy Policy link (`vercel` hosted `/privacy`), Terms (`/terms`), Sign Out, and clear **Delete Account** button (`Overdue Crimson #B91C1C` outline) with 2-step cross-platform confirmation (`lib/confirm.ts`).

### 6.6 Hard Paywall (`app/upgrade.tsx`)
- **Purpose:** Convert on invoice #3 (`invoices_created_count >= 2`) with high-trust transparency.
- **Visual Architecture:**
  - **Cab Charcoal Hero (`#1C1917`):** Crisp **TradeVoice Stamp Mark** + `"KEEP BILLING FROM THE TRUCK"` (`BarlowCondensed_800ExtraBold 34sp` `#FAF8F5`) + honest subtitle `"You've used your 2 free invoices. Start your 3-day free trial for unlimited voice tickets."`
  - **1:1 Implemented Feature Checklist (5 rows, Lucide icons, zero vaporware):**
    1. `Mic` — **Unlimited Voice-to-PDF Invoices** (`(tabs)/index.tsx` & `app/invoice/[id].tsx`)
    2. `Cpu` — **AI Structuring + Offline Regex Fallback** (`parse-voice-invoice` Edge Function + `lib/voiceParser.ts`)
    3. `BellRing` — **1-Tap Payment Reminder SMS / WhatsApp** (`(tabs)/invoices.tsx` Unpaid/Overdue rows)
    4. `MessageSquare` — **Custom Missed-Call Templates & Lead Log** (`(tabs)/leads.tsx`)
    5. `CloudCheck` — **Encrypted Cloud Backup & Restore** (Supabase RLS sync in `(tabs)/settings.tsx`)
  - **Plan Selector Cards (`56dp+` height, `2dp` active `#EA580C` border):**
    - **Annual (`$rc_annual`, Recommended):** `$129.00 / year` — Badge: `"3-DAY FREE TRIAL • SAVE 28%"`
    - **Monthly (`$rc_monthly`):** `$14.99 / month` — Flexible monthly billing
  - **Sticky Footer:** `56dp` `#EA580C` CTA (`"Start 3-Day Free Trial"` / `"Subscribe Monthly"`), `"Restore Purchases"`, and clickable `/terms` & `/privacy` links.

### 6.7 Onboarding (`app/onboarding.tsx`)
- **Purpose:** Under-30-second cab setup before the first voice invoice.
- **Visual Architecture (3 crisp steps with segmented 3-bar progress indicator):**
  - **Step 1 — Your Trade:** 2-column grid of `56dp` tactile trade tiles (`Plumbing`, `Electrical`, `HVAC`, `Handyman`, `Mobile Mechanic`, `Landscaping`, `General`) with Lucide icons (`trade_category`).
  - **Step 2 — Shop Ticket Header:** `trade_name`, `owner_name`, `phone`, `tax_rate_percent`, and optional `payment_link_url` — pre-filled with clean defaults so users advance quickly.
  - **Step 3 — Cab Mic Check:** Explains why Microphone permission is requested (voice-to-invoice parsing only, never background listening) with a `56dp` `"Allow Mic & Create First Ticket"` CTA.

---

## 7. Motion & Haptic Choreography

Every tactile interaction pairs subtle native motion (`150–250ms`, `react-native-reanimated`) with `expo-haptics`, automatically simplifying to instant opacity/color swaps when `AccessibilityInfo.isReduceMotionEnabled()` is true:

| Event | Motion Spec | Haptic Cue (`expo-haptics`) |
| :--- | :--- | :--- |
| **Voice Mic Press / Hold** | Scale `1.0 → 0.94` (`100ms`), outer ring expands `1.0 → 1.18` (`200ms` spring) | `ImpactFeedbackStyle.Heavy` |
| **Voice Recording Stop** | Ring snaps back (`150ms` ease-out), VU bars settle to `2dp` baseline | `ImpactFeedbackStyle.Medium` |
| **Invoice Line Item Added** | Row slides in `12dp → 0` + opacity `0 → 1` (`180ms` ease-out) | `ImpactFeedbackStyle.Light` |
| **Invoice Sent / Marked Paid** | Status stamp scales `1.25 → 1.0` (`200ms` crisp mechanical settle) | `NotificationFeedbackType.Success` |
| **Validation / Mic Error** | Subtle horizontal shake (`±4dp`, 2 cycles, `180ms`) + crimson border | `NotificationFeedbackType.Error` |
| **Missed-Call Reply Launch** | Card press opacity `0.85` (`80ms`) + Android ripple | `ImpactFeedbackStyle.Medium` |

---

## 8. Appendix: Brand Asset Specifications & `image-generator` Prompts

> **Asset Directory:** `tradevoice/assets/`  
> **Verification Gate:** Must pass `factory_cli.py verify-assets` (`icon.png` >=1024x1024 PNG, `adaptive-icon.png` >=1024x1024 RGBA PNG with `top_left_alpha === 0` and artwork inside 66% center safe zone, `splash.png` >=1024x1024 RGBA PNG, `favicon.png` >=48x48 RGBA PNG).

### Prompt A — Master App Icon (`icon.png`, 1024x1024)
> Minimalist industrial mobile app icon for "TradeVoice", flat geometric vector emblem centered on a solid warm forged charcoal `#1C1917` square background with subtle brushed-metal matte texture. In the center, a bold iconic mark combining three clean geometric acoustic soundwave bars on the left seamlessly transforming into a crisp work-order invoice ticket corner and rugged wrench-chevron silhouette in high-visibility Safety Signal Orange (`#EA580C`) and crisp off-white shop paper (`#FAF7F0`). High contrast, thick clean vector geometry, zero text, zero letters, zero gradients, zero 3D bevels, zero realistic photos, centered with generous outer margin.

### Prompt B — Android Adaptive Icon Foreground (`adaptive-icon.png`, 1024x1024 RGBA)
> Isolated flat geometric vector emblem ONLY on a completely solid transparent or pure chroma-clean background (to be converted to RGBA alpha=0 around all edges). Exact centered composition strictly inside the inner 66% safe zone (at least 17% empty margin on all four sides): a bold industrial mark merging three clean Safety Signal Orange (`#EA580C`) acoustic waveform bars with a crisp off-white (`#FAF7F0`) stylized shop-ticket chevron/notch. Razor-sharp geometric edges, flat 2D vector style, no background card, no border, no drop shadow, no text, no letters.

### Prompt C — Splash Screen Emblem (`splash.png`, 1024x1024 RGBA)
> Centered minimalist industrial emblem for TradeVoice on a clean transparent (or `#1C1917` solid converted to RGBA) canvas: the Safety Signal Orange (`#EA580C`) acoustic-wave + off-white (`#FAF7F0`) work-order chevron icon centered cleanly in the middle 35% of the square frame, crisp flat 2D vector graphic, zero text, zero clutter, generous breathing room.
