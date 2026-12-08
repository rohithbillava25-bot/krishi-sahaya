# AI & NLP Concepts Used in KrishiSahaya

## 1. Retrieval-Augmented Generation (RAG) with Local BM25

Instead of using an external vector database or OpenAI File Search, KrishiSahaya implements **Retrieval-Augmented Generation (RAG)** with **local Okapi BM25 retrieval** (`src/server/pipeline/retriever.ts`):

1. **Curated Corpus (`/data/kb/*.json`):** 22 structured agricultural documents covering Karnataka Rabi/December cereals, millets, pulses, oilseeds, horticulture, plantation crops, general practices, and government schemes—validated at build/startup with Zod (`KnowledgeEntrySchema`).
2. **Domain Normalization & Synonym Expansion:** Queries are tokenized, stripped of English stopwords, normalized from plural to singular (`leaves -> leaf`, `spots -> spot`), and expanded with regional Kannada/Hindi agricultural terms (`chana -> chickpea bengal gram`, `vime -> insurance pmfby`, `bhatta -> paddy rice`, `adike -> arecanut`).
3. **Metadata Boosting & Threshold Gating:** Raw `BM25Okapi` scores must clear a lexical overlap gate (`>= 4.5`) before receiving metadata boosts (`+1.1` exact crop match, `+0.5` topic match, `+0.35` North vs. South/Malnad Karnataka region match). Passages below `5.0` are rejected so out-of-domain questions return `no_match: true` rather than forcing a bad match.
4. **Grounded Generation (Groq Chat Completions):** Retrieved passages and tool outputs are injected into Groq's system prompt with strict instructions: cite only provided sources and dates, never invent chemical dosages, prices, or deadlines, and escalate to KVK / Kisan Call Centre (`1800-180-1551`) when no verified passage matches.

---

## 2. Deterministic Safety-First Routing & Guardrails

KrishiSahaya uses a **two-tier safety stack**:
1. **Pre-Model Deterministic Safety Rules (`src/server/pipeline/safety.ts`):**
   - Covers self-harm (`14416`), pesticide poisoning (`108` / `1800-116-117`), snake/scorpion bites (`108`), electric shock (`112`), and fire emergencies across English, Hinglish, and Kannada transliterations (`keetanashaka kudididdane`, `haavu kachide`, `benki hattide`).
   - Includes **false-positive exclusions** so agricultural phrases like *"crop poisoned by weeds"*, *"transplant shock"*, and *"fire ants"* are NOT misclassified as human emergencies.
   - **Hard Bypass:** Any emergency match sets `provider = "safety_rules_only"`, `model_bypassed = true`, and returns immediately without calling Groq or retrieval.
2. **Optional Groq Guard Moderation (`meta-llama/llama-prompt-guard-2-86m`):**
   - Runs only after Stage 1 passes. Screens for prompt-injection / unsafe inputs and **skips silently** if the guard endpoint is unavailable, errors, or times out.

---

## 3. Tool / Function Calling (OpenAI-Compatible Groq Schema)

`GroqProvider` passes JSON tool schemas (`src/server/tools/registry.ts`) to `https://api.groq.com/openai/v1/chat/completions`:
- `get_weather_forecast(location, days)` -> calls Open-Meteo geocoding + forecast APIs (`<= 5s` timeout, 10-minute TTL cache) and computes deterministic spraying/irrigation advice.
- `get_helpline_contacts(topic)` -> returns verified GoI/GoK helpline numbers (`1800-180-1551`, `112`, `108`, `1800-116-117`, `14416`).

---

## 4. Explainability & Graceful Fallback

- **Explainable Pipeline Trace:** Every response includes `pipeline_trace` showing safety status, extracted crop/location/topic, BM25 vs. boosted scores, tools invoked, and the actual provider used.
- **Zero-Crash Fallback:** If `GROQ_API_KEY` is missing or Groq returns `401`, `429`, `5xx`, or times out (even after fast fallback to `openai/gpt-oss-20b`), `AdvisoryOrchestrator` seamlessly falls back to `OfflineProvider` and reports `provider: "offline"` to the UI badge.
