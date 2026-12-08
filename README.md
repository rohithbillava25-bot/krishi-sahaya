# KrishiSahaya — Karnataka Agriculture & Safety Advisory

KrishiSahaya is a single-deployment **Next.js (App Router + TypeScript)** conversational agriculture advisory and farm-safety assistant focused on Karnataka (all 31 districts, Rabi/December focus, India-ready).

It runs as **one Vercel-ready Next.js project at the repository root** with:
- Deterministic **pre-model emergency safety screening** (English, Hinglish, and Kannada transliteration) that bypasses AI completely for life-safety crises (`112`, `108`, `1800-116-117`, `14416`).
- **Local Okapi BM25 retrieval** over 22 Zod-validated official knowledge base entries bundled from [`data/kb/`](data/kb).
- **Groq AI provider** (`https://api.groq.com/openai/v1`) with tool/function calling (`get_weather_forecast`, `get_helpline_contacts`), optional Prompt Guard moderation, strict grounding rules, and **automatic fallback to the built-in offline provider** whenever `GROQ_API_KEY` is absent, rate-limited, or unavailable.
- Live **Open-Meteo** weather & spraying advice (5s max timeout, 10-minute TTL cache) and clearly flagged **demo** mandi rates.

> **Backend Port Note:** The original Phase 1 Python FastAPI backend (`backend/`) was ported completely to TypeScript Next.js Route Handlers (`src/app/api/*` and `src/server/*`) and removed once all unit, route, and evaluation tests passed in TypeScript.

---

## Local Setup & Commands

### Prerequisites
- Node.js 20+ (tested on Node v26.14.0) and `npm`

### 1. Install Dependencies
```bash
npm install
```

### 2. Environment Setup (Optional — Works Keyless in Offline Mode)
KrishiSahaya works out of the box with **zero environment variables** in `offline` mode.

To enable live Groq AI responses locally, create `.env.local` in the project root (already in `.gitignore`):
```env
GROQ_API_KEY=your_groq_api_key_here
# Optional overrides:
# GROQ_MODEL=openai/gpt-oss-120b
# LLM_PROVIDER=groq
```
Never commit `.env.local` or `.env`. Use [`.env.example`](.env.example) as a blank template.

### 3. Run Locally
```bash
# Development server (http://localhost:3000)
npm run dev

# Production build & local production server (same as Vercel)
npm run build
npm run start
```

### 4. Run Tests, Evaluation & Lint
```bash
# Vitest unit + API route tests (passes with zero env vars)
npm test

# 30-question evaluation (offline mode, plus Groq mode if GROQ_API_KEY is set locally)
npm run eval

# ESLint
npm run lint

# Playwright E2E across 7 demo scenarios at 1440px & 390px (against running server on :3000)
node tests/demo-e2e.mjs
```

---

## Deploying to Vercel (Single Project)

1. Push this repository to GitHub (Root Directory = project root; no custom root directory or build command needed).
2. Import the repository in Vercel (`Framework Preset: Next.js`).
3. In **Project Settings -> Environment Variables**, add:
   - `GROQ_API_KEY` (mark as **Sensitive**)
   - `GROQ_MODEL` (optional, default `openai/gpt-oss-120b`)
   - `LLM_PROVIDER` (optional, defaults to `groq` when `GROQ_API_KEY` is set, or `offline` otherwise)
4. Trigger a **Redeploy** after adding or changing environment variables.
5. Verify `/api/health` returns `{"status":"ok","provider":"groq","kb_entries_loaded":22,...}`.

See [`docs/DEPLOY.md`](docs/DEPLOY.md) for exact click-by-click instructions.

---

## Documentation Index
- [`docs/DEPLOY.md`](docs/DEPLOY.md) — Click-by-click Vercel deployment & live verification checklist
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Single Next.js architecture, 6-stage pipeline, and TS port notes
- [`docs/ai-concepts.md`](docs/ai-concepts.md) — BM25 RAG, Groq tool calling, safety gating, and grounding design
- [`docs/phase2-groq.md`](docs/phase2-groq.md) — Groq provider specification, model catalog, and fallback rules
- [`docs/test-report.md`](docs/test-report.md) — Vitest, 30-question side-by-side eval, and Playwright verification results
- [`docs/viva-questions.md`](docs/viva-questions.md) — VTU examiner Q&A
- [`docs/sources.md`](docs/sources.md) — Verified official Karnataka & Indian agricultural sources
- [`docs/design-research.md`](docs/design-research.md) — Benchmark UX research and WCAG contrast verification
