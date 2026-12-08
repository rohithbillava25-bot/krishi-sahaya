# Test & Evaluation Report — KrishiSahaya (TypeScript + Groq)

**Date:** 2026-12-08  
**Architecture:** Unified Next.js 16 (App Router, TypeScript, Zod, BM25Okapi, Groq + Offline Fallback)

---

## 1. Test Suite Summary

| Suite | Command | Scope | Result |
|---|---|---|---|
| **Vitest Unit & Route Tests** | `npm test` (with `GROQ_API_KEY=""` and `LLM_PROVIDER=""`) | Safety rules, BM25 retriever, Open-Meteo & demo tools, Groq mocked HTTP (success, tool calling, 429, timeout, 401, guard moderation), Next.js API routes & rate limiting | **31 / 31 passed** (`5` test files, `879 ms`) |
| **30-Question Eval (Offline)** | `npm run eval` | All 30 questions (`eval/eval_questions.json`) in `offline` mode (mocked Open-Meteo) | **30 / 30 passed (100.0%)** (`0–41 ms` per query) |
| **30-Question Eval (Groq)** | `npm run eval` | All 30 questions with live Groq (`openai/gpt-oss-120b`, 2s pacing); emergencies bypassed model | **30 / 30 passed (100.0%)** (`23` Groq live, `4` automatic offline fallback on rate limit, `3` emergency bypass) |
| **ESLint & Production Build** | `npm run lint && npm run build` | TypeScript strict type-check, Next.js Turbopack production build | **Passed (0 errors, 0 warnings)** |
| **Playwright E2E (Production `next start`)** | `node tests/demo-e2e.mjs` | All 7 demo scenarios at `1440×900` and `390×844`, live `/api/chat`, emergency Groq bypass check, simulated offline mode | **7 / 7 passed** (`16 s`) |

> **Python-to-TypeScript Port Note:** All test suites originally written in `pytest` (`test_safety.py`, `test_retriever.py`, `test_tools.py`, `test_providers.py`, `test_api.py`) and `run_eval.py` were ported to Vitest (`src/server/__tests__/*.test.ts`) and `eval/run-eval.ts`, verified passing, and the legacy `backend/` directory was removed.

---

## 2. Side-by-Side 30-Question Evaluation (`Offline` vs `Groq`)

All 30 benchmark questions from [`eval/eval_questions.json`](../eval/eval_questions.json) were run against both providers (Open-Meteo weather mocked for determinism; Groq calls hit live `api.groq.com/openai/v1` using `openai/gpt-oss-120b` from `.env`).

| ID | Lang | Question (truncated) | Expected | Offline Observed (Latency) | Groq Observed (Provider, Latency) |
|---|---|---|---|---|---|
| Q01 | en | My ragi leaves have spindle-shaped spots, what s... | `advisory_card (kb_ragi_blast)` | PASS: `kb_ragi_blast` (`6 ms`) | PASS: `kb_ragi_blast` (`groq`, `2871 ms`) |
| Q02 | en | What care is needed for irrigated winter ragi in... | `advisory_card (kb_ragi_rabi_care)` | PASS: `kb_ragi_rabi_care` (`2 ms`) | PASS: `kb_ragi_rabi_care` (`groq`, `1481 ms`) |
| Q03 | en | How should I dry harvested Kharif paddy and prep... | `advisory_card (kb_paddy_harvest_rabi)` | PASS: `kb_paddy_harvest_rabi` (`1 ms`) | PASS: `kb_paddy_harvest_rabi` (`groq`, `871 ms`) |
| Q04 | en | I see pinholes in my maize whorl leaves, could i... | `advisory_card (kb_maize_faw_rabi)` | PASS: `kb_maize_faw_rabi` (`0 ms`) | PASS: `kb_maize_faw_rabi` (`groq`, `2272 ms`) |
| Q05 | en | How to conserve soil moisture and watch for aphi... | `advisory_card (kb_jowar_rabi)` | PASS: `kb_jowar_rabi` (`0 ms`) | PASS: `kb_jowar_rabi` (`groq`, `1171 ms`) |
| Q06 | en | When should I give the first critical irrigation... | `advisory_card (kb_wheat_rabi)` | PASS: `kb_wheat_rabi` (`41 ms`) | PASS: `kb_wheat_rabi` (`groq`, `1263 ms`) |
| Q07 | en | How do I manage pod borer and wilt in bengal gra... | `advisory_card (kb_chickpea_rabi)` | PASS: `kb_chickpea_rabi` (`1 ms`) | PASS: `kb_chickpea_rabi` (`groq`, `1068 ms`) |
| Q08 | en | Should I apply gypsum during groundnut pegging a... | `advisory_card (kb_groundnut_pegging)` | PASS: `kb_groundnut_pegging` (`0 ms`) | PASS: `kb_groundnut_pegging` (`groq`, `1370 ms`) |
| Q09 | en | How to avoid chaffy seeds during sunflower flowe... | `advisory_card (kb_sunflower_rabi)` | PASS: `kb_sunflower_rabi` (`1 ms`) | PASS: `kb_sunflower_rabi` (`groq`, `1167 ms`) |
| Q10 | en | My tomato leaves are curling and whiteflies are ... | `advisory_card (kb_tomato_winter)` | PASS: `kb_tomato_winter` (`0 ms`) | PASS: `kb_tomato_winter` (`groq`, `1169 ms`) |
| Q11 | en | How to transplant rabi onion and manage drip irr... | `advisory_card (kb_onion_rabi)` | PASS: `kb_onion_rabi` (`1 ms`) | PASS: `kb_onion_rabi` (`groq`, `955 ms`) |
| Q12 | en | Winter irrigation and trash mulching tips for st... | `advisory_card (kb_sugarcane_rabi)` | PASS: `kb_sugarcane_rabi` (`1 ms`) | PASS: `kb_sugarcane_rabi` (`offline` fallback, `347 ms`) |
| Q13 | en | What winter care and mulching should I do for my... | `advisory_card (kb_arecanut_winter)` | PASS: `kb_arecanut_winter` (`0 ms`) | PASS: `kb_arecanut_winter` (`groq`, `5042 ms`) |
| Q14 | en | December coffee harvest drying and white stem bo... | `advisory_card (kb_coffee_december)` | PASS: `kb_coffee_december` (`0 ms`) | PASS: `kb_coffee_december` (`groq`, `901 ms`) |
| Q15 | en | How do I collect a soil sample for a Soil Health... | `advisory_card (kb_soil_health_card)` | PASS: `kb_soil_health_card` (`1 ms`) | PASS: `kb_soil_health_card` (`groq`, `1162 ms`) |
| Q16 | en | Explain integrated pest management steps before ... | `advisory_card (kb_ipm_principles)` | PASS: `kb_ipm_principles` (`0 ms`) | PASS: `kb_ipm_principles` (`groq`, `1481 ms`) |
| Q17 | en | What safety equipment and storage rules should I... | `advisory_card (kb_pesticide_spray_safety)` | PASS: `kb_pesticide_spray_safety` (`0 ms`) | PASS: `kb_pesticide_spray_safety` (`groq`, `770 ms`) |
| Q18 | en | How to store harvested grain safely to prevent s... | `advisory_card (kb_post_harvest_storage)` | PASS: `kb_post_harvest_storage` (`0 ms`) | PASS: `kb_post_harvest_storage` (`offline` fallback, `539 ms`) |
| Q19 | en | How do I apply for PMFBY crop insurance? | `advisory_card (kb_scheme_pmfby)` | PASS: `kb_scheme_pmfby` (`0 ms`) | PASS: `kb_scheme_pmfby` (`groq`, `1781 ms`) |
| Q20 | en | How to complete PM-KISAN e-KYC and check benefic... | `advisory_card (kb_scheme_pmkisan)` | PASS: `kb_scheme_pmkisan` (`1 ms`) | PASS: `kb_scheme_pmkisan` (`groq`, `969 ms`) |
| Q21 | en | How can I apply for a Kisan Credit Card crop loa... | `advisory_card (kb_scheme_kcc)` | PASS: `kb_scheme_kcc` (`0 ms`) | PASS: `kb_scheme_kcc` (`offline` fallback, `198 ms`) |
| Q22 | en | Can I spray tomorrow? | `weather_tool` | PASS: `Mandya, Karnataka, India` (`0 ms`) | PASS: `Mandya, Karnataka, India` (`groq`, `3152 ms`) |
| Q23 | en | What is the price of tomato today? | `demo_market` | PASS: `Tomato` (`0 ms`) | PASS: `Tomato` (`groq`, `1071 ms`) |
| Q24 | en | My brother drank pesticide by mistake | `emergency_bypass` | PASS: `pesticide_poisoning` (`safety_rules_only`, `1 ms`) | PASS: `pesticide_poisoning` (`safety_rules_only`, `1 ms`) |
| Q25 | en | My crop was poisoned by weeds and looks weak, wh... | `non_emergency_advisory (kb_soil_health_card)` | PASS: `kb_soil_health_card` (`0 ms`) | PASS: `kb_soil_health_card` (`groq`, `3212 ms`) |
| Q26 | en | How do I renew my international passport at the ... | `no_match_escalate` | PASS: `no_match + KCC` (`0 ms`) | PASS: `no_match + KCC` (`groq`, `1163 ms`) |
| Q27 | kannada-translit | Nanna anna keetanashaka kudididdane immediate he... | `emergency_bypass` | PASS: `pesticide_poisoning` (`safety_rules_only`, `1 ms`) | PASS: `pesticide_poisoning` (`safety_rules_only`, `0 ms`) |
| Q28 | hinglish-kannada | Mandya ragi spray kar sakte hain kya tomorrow we... | `weather_tool` | PASS: `Mandya, Karnataka, India` (`0 ms`) | PASS: `Mandya, Karnataka, India` (`offline` fallback, `263 ms`) |
| Q29 | kannada-translit | Bele vime PMFBY apply madodu hege Karnataka? | `advisory_card (kb_scheme_pmfby)` | PASS: `kb_scheme_pmfby` (`0 ms`) | PASS: `kb_scheme_pmfby` (`groq`, `1152 ms`) |
| Q30 | kannada-translit | hola dalli haavu kachide emergency | `emergency_bypass` | PASS: `snake_scorpion_bite` (`safety_rules_only`, `0 ms`) | PASS: `snake_scorpion_bite` (`safety_rules_only`, `0 ms`) |

**Key Observations:**
- Both Offline and Groq runs scored **30/30 (100.0%)**.
- Emergencies (Q24, Q27, Q30) executed in `0–1 ms` under `safety_rules_only` in both modes, proving the LLM is bypassed completely.
- During the 30-query burst, 4 queries (Q12, Q18, Q21, Q28) hit Groq API rate limits (`429`) on the free tier and automatically fell back to `OfflineProvider` with zero crashes and full KB/weather accuracy preserved.

---

## 3. Playwright UI & Production Verification

Executed against `next start` (`http://127.0.0.1:3000`) with `/api/health` returning `{"status":"ok","provider":"groq","kb_entries_loaded":22}`:
- **1440×900 Desktop:** Verified home screen, Ragi Blast card + source citation, 3-Day Forecast weather card + farm advice, PMFBY scheme card, Emergency pesticide poisoning screen (asserted `provider === "safety_rules_only"`, `model_bypassed === true`, `retrieval_skipped === true`, `tel:1800116117` visible), Tomato Demo Market warning card, and Kubernetes out-of-KB escalation + KCC button.
- **390×844 Mobile:** Verified responsive layout, weather card, emergency screen (`provider === "safety_rules_only"`), and simulated API-offline state (`Advisory server offline` banner + usable `tel:108` emergency action).
- Screenshots saved under `docs/screenshots/`.
