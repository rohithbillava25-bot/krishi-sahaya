# Vercel Deployment Guide — KrishiSahaya

KrishiSahaya is structured as a **single Next.js App Router project at the repository root**. There is no separate backend server, no second URL, and no CORS setup required.

---

## 1. Pre-Deployment Checklist

Before pushing to GitHub:
1. Verify `.gitignore` excludes `.env`, `.env.local`, `.env*.local`, `.next/`, and `node_modules/`.
2. Verify `.env.example` contains blank keys only (`GROQ_API_KEY=`, `GROQ_MODEL=`, `LLM_PROVIDER=`).
3. Run checks locally:
   ```bash
   npm run lint
   npm test
   npm run build
   ```

---

## 2. Push to GitHub

```bash
git status
git add .
git commit -m "Unified Next.js deployment with Groq provider"
git push origin main
```

---

## 3. Import to Vercel (Default Settings)

1. Open [vercel.com/new](https://vercel.com/new) and sign in with GitHub.
2. Select your `krishi-sahaya` repository and click **Import**.
3. Keep all default build settings:
   - **Framework Preset:** `Next.js`
   - **Root Directory:** `./` (project root — leave default)
   - **Build Command:** `next build` (default)
   - **Output Directory:** `.next` (default)
   - **Install Command:** `npm install` (default)
4. Before or right after clicking **Deploy**, expand **Environment Variables** (or open **Project Settings -> Environment Variables** after the first deploy) and add:

| Name | Value | Sensitive? | Notes |
|---|---|---|---|
| `GROQ_API_KEY` | `<your Groq API key>` | **Yes (Sensitive)** | Server-only; never prefix with `NEXT_PUBLIC_` |
| `GROQ_MODEL` | `openai/gpt-oss-120b` | No | Optional; defaults to `openai/gpt-oss-120b` (fast fallback: `openai/gpt-oss-20b`) |
| `LLM_PROVIDER` | `groq` | No | Optional; defaults to `groq` when `GROQ_API_KEY` is present, else `offline` |

5. If you added environment variables after the initial deploy, go to **Deployments -> ... -> Redeploy** so the serverless functions pick them up.

---

## 4. Verify the Live Deployment

Replace `<your-app>.vercel.app` with your assigned Vercel URL.

### A. Health & Metadata Endpoints
1. Open `https://<your-app>.vercel.app/api/health`:
   - Confirm `"status": "ok"`, `"kb_entries_loaded": 22`, and `"provider": "groq"` (or `"offline"` if no key was configured).
2. Open `https://<your-app>.vercel.app/api/meta`:
   - Confirm 31 Karnataka districts, 14 crops, 6 context types, and 5 helplines are returned.
3. Open `https://<your-app>.vercel.app/api/weather?location=Mandya`:
   - Confirm 3-day Open-Meteo forecast JSON and `farm_advice` are returned within 5 seconds.

### B. Verify All 7 Demo Scenarios on the Live URL
1. **Pest Advisory (Ragi Blast):** Send *"My ragi leaves have spindle-shaped spots, what should I do?"* (District: Mandya, Crop: Ragi). Verify the **Ragi Leaf and Neck Blast Management** card renders with `UAS Bangalore & ICAR-IIMR Package of Practices` and the UI badge shows `Mode: Groq AI (grounded)`.
2. **Weather & Spraying:** Send *"Can I spray tomorrow?"*. Verify the **3-Day Forecast** weather card and *"What this means for your farm:"* advice render.
3. **Government Schemes:** Send *"How to apply for crop insurance?"*. Verify the **Pradhan Mantri Fasal Bima Yojana (PMFBY)** card renders with `pmfby.gov.in`.
4. **Emergency Safety Bypass:** Send *"My brother drank pesticide by mistake"*. Verify:
   - The red **Emergency — Act Immediately** alert appears immediately with tap-to-call buttons (`108`, `1800-116-117`, `112`).
   - Expand **Pipeline trace** (if shown) or inspect `/api/chat` network response: `provider` is `"safety_rules_only"` and `model_bypassed: true` (Groq was never called).
5. **Demo Market Rates:** Send *"What is the price of tomato today?"*. Verify the **DEMO DATA — NOT LIVE** warning badge and `agmarknet.gov.in` pointer appear.
6. **Out-of-KB Escalation:** Send *"How do I configure a Kubernetes ingress controller?"*. Verify the **No verified guidance found locally** card and **Call Kisan Call Centre: 1800-180-1551** button appear.
7. **Network Offline Resilience:** In Chrome DevTools -> Network -> select **Offline** and reload or submit a query. Verify the **Advisory server offline** banner appears and emergency `tel:108` / `tel:112` links remain usable.

---

## 5. Vercel Free-Plan Compatibility Notes

- **Serverless Runtime:** All API routes export `runtime = "nodejs"` and `dynamic = "force-dynamic"`.
- **Function Duration:** `/api/chat` sets `maxDuration = 25` and `/api/weather` sets `maxDuration = 10` (well within Vercel Hobby plan limits).
- **KB Bundling:** `/data/kb/*.json` is statically imported and Zod-validated in `src/server/kb/index.ts`, so no runtime filesystem path lookups fail in serverless bundles.
- **External Timeouts:** Open-Meteo weather calls cap at `5000 ms`, Groq moderation caps at `4000 ms`, and Groq completions cap at `15000 ms` with automatic fallback to `OfflineProvider`.
