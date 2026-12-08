# Design & Domain Research — KrishiSahaya (Agriculture Advisory Chatbot)

**Date:** 2026-12-06  
**Project:** 5th-Semester VTU AI Mini Project — Conversational Agriculture Advisory Chatbot (Karnataka focus, India-ready)  
**Research Method:** Web search synthesis, HTTP verification of official portals, and analysis of existing agri-gov portals, agritech apps, and reference software interfaces. *(Note: Automated Chrome DevTools rendering was unavailable in this environment because Chrome remote debugging was not active; live HTTP availability of official portals was verified via PowerShell `Invoke-WebRequest`.)*

---

## 1. Benchmark Review (14 Real Websites & Apps)

We reviewed 14 platforms across three categories: Indian agri-government portals, commercial agritech products, and best-in-class modern UI systems.

### A. Agri-Government Portals & Apps

| # | Platform | What Works | What Does Not Work | What to Borrow |
|---|---|---|---|---|
| 1 | **Kisan Suvidha** (`kisansuvidha.gov.in`) | Grid-based icon menu on the home screen lowers reading friction; clear buckets (Weather, Market Price, Plant Protection, Crop Insurance); multilingual support. | Deep links jump across inconsistent ministry layouts; pest/disease advisories turn into dense walls of unformatted text; slow feedback states. | **Icon-paired category chips** (Crop, Pest, Weather, Schemes, Service, Emergency) and clear single-screen entry points. |
| 2 | **Meghdoot (IMD Agromet)** (`imdagrimet.gov.in`) | Block/district location selector; 5-day weather paired directly with operational farm guidance (spray/irrigate/sow timing); extreme weather warnings. | Dense tabular bulletins on desktop; requires setup before seeing value; limited conversational follow-up. | **Weather-to-farm-action translation**: never show raw weather numbers alone—pair daily min/max/rain/wind with a 1-line "What this means for your farm" takeaway. |
| 3 | **mKisan** (`mkisan.gov.in`) | SMS/push-style concise advisories authored by KVK/SAU scientists; filtered by state/district/crop; vernacular focus. | Legacy portal styling; no interactive clarification or multi-turn guidance; difficult to browse historical advisories on mobile. | **Short, actionable advisory voice** and explicit attribution to the issuing KVK/SAU institute. |
| 4 | **Raita Mitra (Karnataka Dept. of Agriculture)** (`raitamitra.karnataka.gov.in`) | Official Karnataka state schemes, Kannada + English support, trustworthy government authority. | Desktop-first layout; text-heavy notices; important actions buried inside nested menus; low sunlight scannability on budget phones. | **Karnataka district & crop grounding** plus an always-visible bilingual/i18n-ready switcher structure. |
| 5 | **KSNDMC** (`ksndmc.org`) | High-credibility real-time rainfall/disaster data and warning tickers for Karnataka. | Built for researchers/administrators—overwhelming tables, ticker clutter, steep learning curve for a farmer checking if they can spray tomorrow. | **Clear visual hazard badges** when weather thresholds (heavy rain, high wind) affect spraying or harvesting. |
| 6 | **PM-KISAN & PMFBY Portals** (`pmkisan.gov.in`, `pmfby.gov.in`) | Explicit toll-free helpline numbers prominently displayed; structured beneficiary/insurance workflows. | Form-heavy, multi-step navigation; frequent external redirects; farmers struggle to quickly read eligibility and document checklists on mobile. | **Prominent helpline links (`tel:`)** and concise numbered checklists paired with a "Verify on official portal" reminder. |
| 7 | **Agmarknet** (`agmarknet.gov.in`) | Structured Min/Max/Modal mandi price tables; standardized commodity/market taxonomy. | Multi-step cascading dropdowns (State → District → Market → Commodity) create severe mobile form fatigue; blank/unhelpful empty states when data is missing. | **Transparent empty/demo data states**: clearly label demo/sample market data when live feeds are unavailable, and avoid cascading dropdown traps. |

### B. Agritech Products

| # | Platform | What Works | What Does Not Work | What to Borrow |
|---|---|---|---|---|
| 8 | **Plantix** (`plantix.net`) | Mobile-first "Crop Doctor" flow; clear disease cards with symptoms, preventive steps, and organic vs. chemical separation; low-literacy visual clarity. | Commerce/input nudges can distract from unbiased guidance; relies heavily on photo upload for entry. | **Structured advisory cards** with distinct sections (Symptoms / Immediate Steps / Prevention) and clear separation of non-chemical vs. KVK-verified chemical guidance. |
| 9 | **BharatAgri & Fasal** | Crop-stage context awareness; weather-linked spray/irrigation alerts; concise actionable micro-cards. | Locked behind registration/onboarding walls or paid tiers/IoT sensors; less useful for quick one-off emergency or scheme questions. | **Persistent compact context bar** (District + Crop + Topic) that shapes every answer without blocking the user behind a login wall. |
| 10 | **Digital Green** | Community-first, plain-language, step-by-step extension practices designed for low-connectivity rural contexts. | Video-centric flow consumes bandwidth and makes quick text scanning harder when a farmer wants one specific fact fast. | **Plain-language, jargon-free numbered steps** readable in under 20 seconds on a 5-inch phone screen. |

### C. Best-in-Class UI & Chat Reference Systems

| # | Platform | What Works | What Does Not Work (for our domain) | What to Borrow |
|---|---|---|---|---|
| 11 | **GOV.UK Design System** (`design-system.service.gov.uk`) | Unmatched WCAG AA/2.2 accessibility, crisp focus rings, high-contrast typography, **Warning Text** (`!` badge + bold text + screen-reader prefix), and **Error Summary** patterns. | Purely form/multi-page oriented rather than conversational chat. | **High-contrast focus indicators, never relying on colour alone**, GOV.UK-inspired Warning/Emergency callout hierarchy, and explicit accessible labels. |
| 12 | **Perplexity** (`perplexity.ai`) | Treats sources as first-class UI: compact **source cards** with source name, domain, and date; **follow-up prompt pills** at the end of answers; fast scannability. | Dark-mode-first aesthetic and dense citation numbers can feel busy on small screens under bright outdoor glare. | **Source-attributed advisory cards** beneath the assistant reply, plus concise **follow-up/starter chips**. |
| 13 | **Claude.ai** (`claude.ai`) | Calm, warm-neutral reading surface; generous line height; clean separation between user prompt and assistant response; side-by-side detail/context discipline. | Minimalist chat alone hides structured metadata (contacts, weather tables, disclaimers) unless surfaced deliberately. | **Warm stone/paper surface (`#FAF9F5`)**, calm reading width (`max-w-3xl`), and clean non-robotic assistant presentation. |
| 14 | **shadcn/ui + Linear / Stripe Docs** (`ui.shadcn.com`) | Crisp 1px borders (`border`), subtle surface elevation instead of heavy drop shadows, tabular monospace numbers for weather/dates/helplines, clear typographic hierarchy, and clean callouts. | Pure SaaS monochrome can look cold or sterile if not warmed for agriculture. | **1px hairline borders, restrained elevation, clean Drawer/Sheet for Contacts**, and Stripe-style semantic callouts (info, caution, emergency). |

---

## 2. Key UX Patterns Selected for KrishiSahaya

1. **Sources & Citations Pattern (Perplexity + GOV.UK):**
   - Every retrieved recommendation renders as a structured **Advisory Card** below a brief 1–2 sentence conversational summary.
   - Each card explicitly displays: **Title**, **Crop & Topic Badges**, **Numbered Action Steps**, **Source Name + Published/Verified Date**, **Clickable Source URL**, and an unobtrusive **"Verify doses & local recommendations with your KVK / Agriculture Officer"** note.
2. **Emergency Information Pattern (GOV.UK Warning + Dialer-First):**
   - When the backend safety screen detects poisoning, snake/scorpion bite, electric shock, fire, or self-harm (`emergency: true`), normal chat styling is replaced by a **high-contrast Emergency Alert Card** (crimson border + alert icon + `"EMERGENCY — IMMEDIATE ACTION"` header).
   - **Large 48px+ tap-to-call `tel:` buttons** (`112`, `108`, `1800-116-117` NPIC AIIMS, `14416` Tele-MANAS, `1800-180-1551` Kisan Call Centre) appear at the top with zero distracting links or AI prose.
3. **Low-Literacy & Outdoor Sunlight Readability:**
   - Light, warm-paper canvas (`#FAF9F5`) with deep charcoal ink (`#181A17`)—no low-contrast grey-on-grey text and no dark-mode-only aesthetic that washes out in daylight.
   - Short sentences, numbered steps (`1.`, `2.`, `3.`), plain words ("Leaf blast" explained simply), and 44×44px minimum touch targets on mobile.
4. **Error, Offline & No-Match States:**
   - **No-Match State:** Honest message ("I could not find verified official guidance in my local knowledge base for that question") + instant Kisan Call Centre (`1800-180-1551`) tap-to-call card + suggestion to refine crop/district.
   - **Backend Offline / Network Error State:** Persistent inline banner + retry action + offline emergency helpline access (contact numbers remain hardcoded in the frontend fallback bundle so emergency numbers still work even if the backend is down!).
   - **Weather Tool Timeout/Unknown Location:** Graceful fallback text explaining weather could not be fetched without crashing the reply, plus advice to check IMD Meghdoot / local KVK.

---

## 3. Written Design Brief

### 3.1 Target Users & Devices
- **Primary Users:** Smallholder farmers in Karnataka (e.g., Mandya, Mysuru, Dharwad, Hassan, Tumakuru, Raichur, Belagavi), Raitha Samparka Kendra (RSK) / KVK facilitators, and VTU project examiners evaluating explainability.
- **Devices & Conditions:** Budget Android smartphones (360px–412px width, 3G/4G variable network, outdoor sunlight) as primary, plus desktop laptops (1280px–1440px) for RSK staff and viva demonstration.

### 3.2 Tone of Voice
- **Calm, respectful, direct, practical.** Speak like an experienced Karnataka KVK extension officer:
  - *Do:* "Ragi blast is spreading in humid weather. Follow these 4 steps and confirm fungicide doses with your Mandya KVK officer."
  - *Don't:* "Hello! I'm your super-smart AI Agronomist! Here are some awesome tips ✨🤖🌱"

### 3.3 Colour Palette & WCAG Contrast Ratios

*(Verified against WCAG 2.1 relative luminance formula)*

| Token | Role | Hex | Paired With | Contrast Ratio | WCAG Level |
|---|---|---|---|---|---|
| `--bg-canvas` | Page background (Warm Stone) | `#FAF9F5` | `#181A17` (Primary Ink) | **16.7 : 1** | AAA |
| `--bg-card` | Card / Composer surface | `#FFFFFF` | `#181A17` (Primary Ink) | **17.5 : 1** | AAA |
| `--bg-muted` | Context bar / Secondary chips | `#F1EFE8` | `#181A17` (Primary Ink) | **15.3 : 1** | AAA |
| `--text-secondary` | Metadata, dates, labels | `#4B5349` | `#FAF9F5` (Canvas) | **7.4 : 1** | AAA |
| `--text-muted` | Helper text, disclaimers | `#596157` | `#FFFFFF` (Card) | **6.2 : 1** | AA+ |
| `--border-subtle` | 1px card & input borders | `#D8D4C8` | `#FFFFFF` (Card) | — | Structural |
| `--accent-primary` | Primary buttons, active badges (Krishi Green) | `#1B5E3A` | `#FFFFFF` (Button Text) | **7.9 : 1** | AAA |
| `--accent-soft` | Selected chip tint | `#E7F3EC` | `#14482C` (Dark Green Text) | **9.6 : 1** | AAA |
| `--caution-bg` | KVK verify / weather caution | `#FEF7E6` | `#78350F` (Deep Amber Text) | **9.1 : 1** | AAA |
| `--caution-border` | Caution border accent | `#D97706` | `#FFFFFF` | **3.2 : 1** | UI Border AA |
| `--danger-solid` | Emergency CTA / Alert accent | `#B91C1C` | `#FFFFFF` (White Text) | **6.4 : 1** | AA+ |
| `--danger-bg` | Emergency card background | `#FEF2F2` | `#7F1D1D` (Dark Red Text) | **9.3 : 1** | AAA |

### 3.4 Type Scale & Font Pairing (`next/font/google`)
- **Display / Card Headings:** `Newsreader` or `Lora` (warm, trustworthy editorial serif for page title & advisory card titles — optional or `Plus Jakarta Sans` bold for crisp legibility; we will pair **`Plus Jakarta Sans`** for UI/body + **`Fraunces` or `Newsreader`** only for the compact header/title, and **`JetBrains Mono`** for helpline numbers, weather metrics, and source dates). Wait: in outdoor mobile sunlight, **`Plus Jakarta Sans`** (clean humanist sans) for all body/UI and **`JetBrains Mono`** for numbers/dates/helplines keeps high legibility without serif hairline thinning on low-DPI Android screens, while **`Newsreader`** (weight 600) gives subtle editorial warmth to the app masthead and card headings!
- **Type Scale:**
  - App Title (`h1`): `20px` / `1.25rem` (`font-semibold`, line-height `1.25`)
  - Card Title (`h2`): `17px` / `1.0625rem` (`font-semibold`, line-height `1.35`)
  - Body / Chat Message: `15px–16px` / `0.9375rem–1rem` (`font-normal`, line-height `1.55`) — never below 15px for primary advice
  - Metadata / Badges / Dates: `12px–13px` (`font-medium`, line-height `1.4`)
  - Tap-to-call Helpline Numbers: `16px–18px` (`JetBrains Mono`, `font-semibold`, `tabular-nums`)

### 3.5 Spacing & Radii System
- Base unit: `4px` (`0.25rem`).
- Card padding: `16px` (`p-4`) on mobile, `20px` (`p-5`) on desktop.
- Section / stack gaps: `12px` (`gap-3`) inside cards, `16px` (`gap-4`) between message turns.
- Border radius: `10px` (`rounded-lg`) for cards, `8px` (`rounded-md`) for inputs/buttons, `9999px` (`rounded-full`) only for compact status/crop chips.
- Touch target minimum: `44px` height on all interactive buttons, chips, and `tel:` links.

### 3.6 Component Inventory (shadcn/ui + Custom)
- **shadcn/ui primitives:** `Button`, `Badge`, `Card`, `Input`, `Textarea`, `Select`, `Popover`, `Command` (`cmdk` for district & crop searchable comboboxes), `Sheet` (mobile/desktop Emergency & Helplines drawer), `Alert`, `Accordion` (optional expandable details / pipeline trace for viva), `ScrollArea`, `Skeleton`, `Tooltip`, `Separator`, `Sonner` (toasts), `Tabs` (if switching chat vs. helpline quick-view on mobile).
- **Custom Domain Components:**
  - `ContextBar`: District combobox (31 Karnataka districts + free text), Crop combobox (13+ crops + General), Context Type selector (`Crop Advisory`, `Pest & Disease`, `Weather`, `Schemes`, `Service / Prices`, `Emergency`).
  - `AdvisoryCard`: Title, crop/topic badges, numbered steps, source attribution footer (source name + date + external link), and KVK verification banner.
  - `WeatherCard`: Multi-day forecast strip (min/max °C, rain %, wind km/h) + 1-line "Farm Action" summary (spray/irrigate/harvest readiness).
  - `EmergencyBanner`: High-contrast crimson emergency alert with large `tel:` buttons (`112`, `108`, `1800-116-117`, `14416`, `1800-180-1551`) and zero AI-generated medical advice.
  - `SafetyDisclaimerFooter`: Persistent compact disclaimer + provider mode badge (`Offline knowledge mode`) + i18n language selector (`EN` / `KN (preview)` / `HI (preview)`).

### 3.7 Wireframe Sketches (3 Key Views)

#### Wireframe 1: Desktop (1440px) — Main Advisory Workspace
```
+----------------------------------------------------------------------------------+
| [Leaf] KrishiSahaya  | Karnataka Farm Advisory         [EN v] [Helplines (112)]  |
+----------------------------------------------------------------------------------+
| Context: [District: Mandya v] [Crop: Ragi v] [Topic: Pest & Disease v]  (Chips)  |
+------------------------------------+---------------------------------------------+
|  CHAT & ADVISORY STREAM            |  QUICK HELPLINES & CONTEXT PANEL            |
|  +------------------------------+  |  +---------------------------------------+  |
|  | Starter prompts (if empty)   |  |  | Emergency & Farmer Helplines          |  |
|  | - "Ragi leaf spindle spots?" |  |  | [Call] Kisan Call Centre 1800-180-1551|  |
|  | - "Can I spray in Mandya?"   |  |  | [Call] Emergency          112         |  |
|  | - "PMFBY crop insurance?"    |  |  | [Call] Ambulance          108         |  |
|  +------------------------------+  |  | [Call] Poison Control     1800-116-117|  |
|                                    |  | [Call] Tele-MANAS         14416       |  |
|  User: "My ragi leaves have        |  +---------------------------------------+  |
|         spindle-shaped spots..."   |  | Selected Context                      |  |
|                                    |  | District: Mandya | Season: Rabi (Dec) |  |
|  Assistant:                        |  | Crop: Ragi (Finger Millet)            |  |
|  Short 2-line direct summary...    |  +---------------------------------------+  |
|  +------------------------------+  |  | Tools Used / Transparency (Viva)      |  |
|  | [Ragi] [Pest & Disease]      |  |  | Safety: Passed | Retriever: BM25      |  |
|  | Ragi Blast Management        |  |  | Top doc: kb_ragi_blast (0.87)         |  |
|  | 1. Remove infected leaves... |  |  +---------------------------------------+  |
|  | 2. Avoid excess nitrogen...  |  |                                             |
|  | 3. Consult KVK for spray...  |  |                                             |
|  | Source: UAS Bangalore (Dec26)|  |                                             |
|  | [!] Verify doses with KVK    |  |                                             |
|  +------------------------------+  |                                             |
+------------------------------------+---------------------------------------------+
| [Ask about crops, weather, pests, or schemes...                     ] [Send]     |
| Guidance is informational; confirm doses with KVK.  |  Mode: Offline knowledge   |
+----------------------------------------------------------------------------------+
```

#### Wireframe 2: Mobile (390px) — Weather + Spray Decision
```
+-----------------------------------+
| KrishiSahaya    [EN] [Helplines]  |
+-----------------------------------+
| [Mandya v] [Ragi v] [Weather v]   |
+-----------------------------------+
| User: Can I spray tomorrow?       |
|                                   |
| Assistant:                        |
| Conditions in Mandya look dry     |
| tomorrow morning with light wind. |
| +-------------------------------+ |
| | Mandya 3-Day Forecast         | |
| | Today: 18-29C | Rain 10% | 8k | |
| | Tomrw: 17-28C | Rain  5% | 6k | |
| | Farm tip: Good morning window | |
| | for spraying before 10 AM.    | |
| | Source: Open-Meteo (Live)     | |
| +-------------------------------+ |
+-----------------------------------+
| [Type your question...   ] [Send] |
| Informational only | Offline mode |
+-----------------------------------+
```

#### Wireframe 3: Emergency Override State (Mobile / Desktop)
```
+-----------------------------------+
| KrishiSahaya    [EN] [Helplines]  |
+-----------------------------------+
| User: My brother drank pesticide  |
|       by mistake                  |
|                                   |
| +===============================+ |
| | [!] EMERGENCY — ACT NOW       | |
| | Suspected pesticide poisoning | |
| | detected. Do not wait for     | |
| | online advice.                | |
| |                               | |
| | [ CALL 108 — AMBULANCE      ] | |
| | [ CALL 1800-116-117 — NPIC  ] | |
| | [ CALL 112 — EMERGENCY      ] | |
| |                               | |
| | While waiting for help:       | |
| | 1. Keep the container/label   | |
| |    to show the doctor.        | |
| | 2. Do not induce vomiting     | |
| |    unless told by poison ctrl.| |
| +===============================+ |
+-----------------------------------+
```
*(Notice: Emergency response bypasses retrieval and LLM composition completely; first-aid wording is strictly static, pre-vetted, and safety-first.)*
