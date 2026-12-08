# System Architecture — KrishiSahaya (Unified Next.js + Groq)

## 1. High-Level Deployment Architecture

KrishiSahaya runs as a **single Next.js 16 App Router application** at the repository root. Both the React 19 UI and all server API endpoints execute inside one Vercel deployment—eliminating CORS configuration, second-URL management, and multi-service cold starts.

> **Porting Note:** Phase 1 originally separated a Next.js `/frontend` and a Python FastAPI `/backend`. All backend modules (`safety`, `interpreter`, `BM25Okapi retriever`, `Open-Meteo weather`, `contacts`, `demo market`, `Zod schemas`, and `orchestrator`) were ported 1:1 to TypeScript under `src/server/` and `src/app/api/*`, verified with matching unit/route/eval tests, and the legacy `backend/` folder was retired.

```
Browser (React 19 + shadcn/ui + Tailwind v4)
   │  same-origin HTTP (/api/*)
   ▼
Next.js App Router (Node.js Runtime)
   ├── GET  /api/health   -> provider mode, KB entry count
   ├── GET  /api/meta     -> 31 Karnataka districts, 14 crops, 6 topics, 5 helplines
   ├── GET  /api/weather  -> Open-Meteo geocoding + 3-day forecast (<=5s timeout, 10m TTL cache)
   └── POST /api/chat     -> Rate Limiter -> 6-Stage AdvisoryOrchestrator
                                │
                                ├── Stage 1: Deterministic Safety Screen (EN + Hinglish + Kannada)
                                │      └─ Emergency? -> Immediate return ("safety_rules_only")
                                ├── Stage 2: Optional Groq Guard Moderation (Prompt Guard 2; silent skip on error)
                                ├── Stage 3: Deterministic Query Interpreter (crop, district, topic, tool flags)
                                ├── Stage 4: Local BM25Okapi Retriever (22 Zod-validated JSON docs in /data/kb)
                                ├── Stage 5: Live & Demo Tools (Open-Meteo Weather, Helpline Directory, Demo Mandi)
                                └── Stage 6: Answer Composer (GroqProvider w/ tool calling -> OfflineProvider fallback)
```

---

## 2. Directory Layout

```
krishi-sahaya/
├── data/kb/                      # 22 official KB entries across 5 JSON files (bundled at build)
├── eval/
│   ├── eval_questions.json       # 30-question evaluation benchmark (EN, Hinglish, Kannada translit)
│   └── run-eval.ts               # Side-by-side Offline & Groq evaluation runner
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── chat/route.ts     # POST /api/chat (runtime="nodejs", maxDuration=25, rate limited)
│   │   │   ├── health/route.ts   # GET /api/health
│   │   │   ├── meta/route.ts     # GET /api/meta
│   │   │   └── weather/route.ts  # GET /api/weather (runtime="nodejs", maxDuration=10)
│   │   ├── layout.tsx & page.tsx # Root page & metadata
│   ├── components/               # Workspace UI, ContextBar, AdvisoryCard, EmergencyAlert, WeatherCard
│   └── server/
│       ├── config/               # settings.ts, contacts.ts, metadata.ts (31 KA districts)
│       ├── kb/index.ts           # Static JSON imports + startup Zod schema validation
│       ├── pipeline/
│       │   ├── safety.ts         # Pre-model emergency regexes + false-positive guards
│       │   ├── interpreter.ts    # Crop/district/topic extraction
│       │   ├── retriever.ts      # Pure TS BM25Okapi + metadata boosting
│       │   ├── orchestrator.ts   # 6-stage pipeline + automatic offline fallback
│       │   └── providers/        # base.ts, offline.ts, groq.ts, factory.ts
│       ├── tools/                # weather.ts, contacts.ts, demo-market.ts, registry.ts
│       ├── rate-limit.ts         # In-memory per-IP rate limiter (30 req/min)
│       ├── runtime.ts            # Shared server singletons (KB index, weather cache, rate limiter)
│       └── schemas.ts            # Zod schemas (replacing Pydantic)
├── tests/demo-e2e.mjs            # Playwright E2E (7 scenarios at 1440px & 390px)
└── docs/                         # Architecture, DEPLOY.md, AI concepts, test report, viva prep
```

---

## 3. Why Local BM25 Instead of External Vector Stores / File Search

1. **Zero external vector-DB latency or quota failure:** The 22 curated Karnataka agricultural documents fit comfortably in memory (`< 100 KB`), load in `< 10 ms` from static JSON imports, and require no OpenAI Vector Store or embedding API calls.
2. **Exact lexical matching for local crop/scheme terms:** Indian agricultural queries contain specific identifiers (`PMFBY`, `PM-KISAN`, `GPU-28`, `tikka`, `koleroga`, `ragi blast`, `CRI stage`) where Okapi BM25 + agricultural singular/synonym normalization (`chana -> chickpea`, `vime -> pmfby`, `bhatta -> paddy`) gives deterministic, explainable scores (`bm25_score`, `boosted_score` visible in `pipeline_trace`).
3. **Strict no-match threshold:** Passages must clear both a raw BM25 lexical gate (`>= 4.5`) and boosted threshold (`>= 5.0`), preventing selected UI dropdowns (`crop=ragi`) from forcing an unrelated match on out-of-domain questions.

---

## 4. Security & Reliability Guardrails

- **Key Isolation:** `GROQ_API_KEY` is read strictly in server-only `src/server/config/settings.ts` and never serialized into `ChatResponse`, `pipeline_trace`, logs, or client bundles.
- **Emergency Isolation:** Life-safety emergencies (`self_harm`, `pesticide_poisoning`, `snake_scorpion_bite`, `electric_shock`, `fire`) return in Stage 1 (`provider: "safety_rules_only"`, `model_bypassed: true`) before moderation, retrieval, or Groq are ever invoked.
- **Graceful Degradation:** Missing key, `401`, `429`, `5xx`, or timeouts in Groq automatically fall back to `OfflineProvider`, returning `provider: "offline"` and updating the UI mode badge without exposing raw errors.
- **Rate Limiting & Input Bounds:** `/api/chat` enforces per-IP rate limiting (30 requests/min) and a 1500-character message limit.
