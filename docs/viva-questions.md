# VTU Viva & Examiner Questions — KrishiSahaya

### 1. Why did you consolidate into a single Next.js TypeScript project instead of a separate Python backend + Next.js frontend?
A unified Next.js App Router codebase at the repository root deploys as a single Vercel project with zero CORS overhead, no second server URL, shared Zod validation, and instant local/production parity (`next build && next start`). All pipeline logic (`safety.ts`, `interpreter.ts`, `retriever.ts`, `weather.ts`, `orchestrator.ts`) was ported 1:1 from Python to TypeScript and verified against the same unit, route, and 30-question evaluation tests.

### 2. Why do you use local BM25Okapi instead of OpenAI File Search or a cloud vector database?
Our verified knowledge base contains 22 curated Karnataka agricultural documents (`data/kb/*.json`), which are bundled directly into the serverless function at build time. Local BM25Okapi runs in `< 10 ms` in memory with zero external API latency, handles exact agricultural keywords (`PMFBY`, `GPU-28`, `CRI stage`, `tikka`, `koleroga`) plus Kannada/Hindi synonyms (`vime`, `chana`, `bhatta`), and exposes transparent `bm25_score` and `boosted_score` values in `pipeline_trace`.

### 3. How do you prevent LLM hallucinations on pesticide dosages or mandi prices?
Three layers enforce grounding:
1. The system prompt restricts Groq strictly to retrieved KB passages and tool results, forbids inventing chemical names, dosages, scheme deadlines, or prices, and mandates citing `source_name` and `updated_date`.
2. Out-of-domain queries fail the BM25 threshold (`>= 4.5` raw, `>= 5.0` boosted) and trigger an honest `no_match` escalation to Kisan Call Centre (`1800-180-1551`) and local KVK/RSK.
3. Market price queries use `get_mandi_prices_demo`, which always returns `is_demo: true` and a prominent `DEMO DATA — NOT LIVE` warning pointing to `agmarknet.gov.in`.

### 4. What happens during a life-safety emergency like pesticide poisoning or snakebite?
Stage 1 (`screenMessage` in `src/server/pipeline/safety.ts`) runs deterministic regexes across English, Hinglish, and Kannada transliterations *before* any LLM or retrieval call. When matched, it returns immediately in ~1 ms with `emergency: true`, `provider: "safety_rules_only"`, `model_bypassed: true`, first-aid steps, and large tap-to-call `tel:` buttons (`108`, `1800-116-117`, `112`, `14416`). Even if Groq is down or the browser loses network access, emergency contacts remain accessible.

### 5. How do you avoid false positives on words like "poisoned" or "shock"?
`safety.ts` applies targeted exclusion regexes (`CROP_POISON_EXCLUSIONS`, `PLANT_SHOCK_EXCLUSIONS`, `AGRI_FIRE_EXCLUSIONS`) so queries like *"My crop was poisoned by weeds"*, *"tomato transplant shock"*, or *"fire ants in groundnut"* are treated as normal agricultural queries rather than human emergencies.

### 6. How does Groq integration handle API errors, rate limits, or missing keys?
`settings.ts` defaults to `offline` mode when `GROQ_API_KEY` is absent. When `GROQ_API_KEY` is set, `GroqProvider` calls `https://api.groq.com/openai/v1/chat/completions` (`openai/gpt-oss-120b`, fast fallback `openai/gpt-oss-20b`). If Groq returns `401`, `429`, `5xx`, or times out, `AdvisoryOrchestrator` automatically falls back to `OfflineProvider`, returns `provider: "offline"`, and updates the UI badge without crashing or exposing raw error messages or API keys.

### 7. How is `GROQ_API_KEY` protected?
`GROQ_API_KEY` is never prefixed with `NEXT_PUBLIC_`, is read only inside server-side `src/server/config/settings.ts`, is excluded from git via `.gitignore` (`.env`, `.env.local`), and is never echoed in responses, logs, or `pipeline_trace`.

### 8. How does live weather integration work?
`WeatherTool` (`src/server/tools/weather.ts`) queries Open-Meteo's keyless geocoding and forecast APIs with an `AbortController` capped at `5000 ms`, caches results in memory for 10 minutes (`600 s`), and translates rainfall probability, total mm, wind speed, and minimum temperature into plain-language spraying and irrigation guidance.
