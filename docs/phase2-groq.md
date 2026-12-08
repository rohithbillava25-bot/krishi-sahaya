# Phase 2 Specification — Groq Provider & Single Next.js Deployment

## 1. Overview

Phase 2 upgrades KrishiSahaya from the two-service Phase 1 prototype (Next.js frontend + Python FastAPI backend) into a **single unified Next.js TypeScript deployment** powered by **Groq** (`https://api.groq.com/openai/v1`) with full **offline fallback**.

Instead of using the OpenAI Responses API or OpenAI File Search / Vector Stores:
- **Retrieval** remains **local Okapi BM25** (`src/server/pipeline/retriever.ts`) over the bundled `/data/kb/*.json` corpus validated with Zod (`src/server/kb/index.ts`).
- **Generation & Tool Calling** use **Groq Chat Completions** (`src/server/pipeline/providers/groq.ts`) implementing the shared `LLMProvider` interface (`src/server/pipeline/providers/base.ts`).

---

## 2. Environment Variables (Server-Only)

Never prefix any secret with `NEXT_PUBLIC_`.

| Variable | Default | Purpose |
|---|---|---|
| `GROQ_API_KEY` | *(empty)* | Server-only Groq API key (`.env.local` locally; Vercel Sensitive Env Var in production) |
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Primary Groq chat completion model (verified against live Groq `/models` catalog; configurable to any active Groq chat model) |
| `GROQ_FAST_MODEL` | `openai/gpt-oss-20b` | Fast fallback model attempted on `429` or `5xx` before falling back to `OfflineProvider` |
| `GROQ_GUARD_MODEL` | `meta-llama/llama-prompt-guard-2-86m` | Optional moderation/prompt-guard model (skips silently if unavailable or errors) |
| `LLM_PROVIDER` | `"groq"` if `GROQ_API_KEY` is set, else `"offline"` | Explicit provider selector (`"groq"` or `"offline"`) |

---

## 3. Safety & Execution Pipeline Order

Every `POST /api/chat` request executes in strict order:
1. **Rate Limit & Input Validation:** In-memory per-IP rate limiter (`30 req / 60s`), Zod payload validation, and `1500`-char message cap.
2. **Deterministic Safety Screen (`screenMessage`):** Immediate emergency bypass (`provider: "safety_rules_only"`, `model_bypassed: true`) for human poisoning, snake/scorpion bite, electric shock, fire, and self-harm. **Groq is never called on emergency inputs.**
3. **Optional Groq Moderation (`moderate`):** Calls `GROQ_GUARD_MODEL` (`4000 ms` timeout). If it errors, rate-limits, or is unavailable, moderation skips silently (`skipped: true`).
4. **Query Interpretation (`interpretQuery`):** Extracts crop, Karnataka district, topic, and weather/market/scheme intent.
5. **Local BM25 Retrieval (`KnowledgeRetriever.search`):** Returns top-3 Zod-validated KB passages clearing lexical and boosted thresholds.
6. **Tool Execution & Groq Grounded Composition:**
   - Pre-fetches Open-Meteo weather (if `needs_weather`), clearly labelled demo mandi prices (if `needs_market_demo`), and helpline contacts.
   - Calls Groq Chat Completions with `tools` (`get_weather_forecast`, `get_helpline_contacts`) and a strict grounding prompt forbidding invented pesticides, doses, prices, or scheme deadlines.
   - **Automatic Offline Fallback:** If `GROQ_API_KEY` is missing, or Groq returns `401`/`429`/`5xx`/timeout, `AdvisoryOrchestrator` falls back to `OfflineProvider` and reports the real `provider: "offline"` in both JSON response and UI badge.
