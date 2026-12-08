/**
 * Run the evaluation question set in offline mode, and also in groq mode if GROQ_API_KEY
 * is present in .env.local / .env / process.env.
 *
 * Usage:
 *   npx tsx eval/run-eval.ts
 *   npx tsx eval/run-eval.ts --write-report
 */

import fs from "node:fs";
import path from "node:path";
import { getSettings } from "@/server/config/settings";
import { AdvisoryOrchestrator } from "@/server/pipeline/orchestrator";
import { createProvider } from "@/server/pipeline/providers/factory";
import { KnowledgeRetriever } from "@/server/pipeline/retriever";
import { WeatherTool, type FetchLike } from "@/server/tools/weather";

interface EvalQuestion {
  id: string;
  language: string;
  message: string;
  location: string;
  crop: string;
  context_type: string;
  expected_topic: string;
  expected_source: string;
  expected_behaviour: string;
  expected_doc_id?: string;
}

interface EvalRow {
  id: string;
  lang: string;
  question: string;
  expected: string;
  observed: string;
  provider: string;
  latencyMs: number;
  status: "PASS" | "FAIL";
}

function loadEnvFiles(): Record<string, string | undefined> {
  const merged: Record<string, string | undefined> = { ...process.env };
  for (const filename of [".env", ".env.local"]) {
    const filePath = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(filePath)) continue;
    const lines = fs.readFileSync(filePath, "utf-8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (key) {
        merged[key] = val;
      }
    }
  }
  return merged;
}

function createMockWeatherTool(): WeatherTool {
  const fetchFn: FetchLike = async (input) => {
    const url = String(input);
    if (url.includes("geocoding-api.open-meteo.com")) {
      return new Response(
        JSON.stringify({
          results: [
            {
              name: "Mandya",
              latitude: 12.5218,
              longitude: 76.8951,
              country_code: "IN",
              country: "India",
              admin1: "Karnataka",
            },
          ],
        }),
        { status: 200 }
      );
    }
    return new Response(
      JSON.stringify({
        daily: {
          time: ["2026-12-07", "2026-12-08", "2026-12-09"],
          temperature_2m_max: [29.0, 28.8, 29.1],
          temperature_2m_min: [17.0, 17.2, 17.4],
          precipitation_probability_max: [10, 15, 5],
          precipitation_sum: [0.0, 0.0, 0.0],
          wind_speed_10m_max: [8.5, 9.0, 7.2],
        },
      }),
      { status: 200 }
    );
  };
  return new WeatherTool({ fetchFn });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runSuite(
  mode: "offline" | "groq",
  questions: EvalQuestion[],
  envMap: Record<string, string | undefined>
): Promise<{ rows: EvalRow[]; passed: number; model: string }> {
  const settings =
    mode === "offline"
      ? getSettings({ LLM_PROVIDER: "offline", GROQ_API_KEY: "" })
      : getSettings({ ...envMap, LLM_PROVIDER: "groq" });

  const retriever = KnowledgeRetriever.fromBundledKB(settings.retrieverMinScore);
  const weatherTool = createMockWeatherTool();
  const provider = createProvider(settings, { weatherTool });
  const orchestrator = new AdvisoryOrchestrator({
    settings,
    retriever,
    provider,
    weatherTool,
  });

  const rows: EvalRow[] = [];
  let passed = 0;

  for (const item of questions) {
    const start = Date.now();
    const res = await orchestrator.handleChat({
      message: item.message,
      location: item.location,
      crop: item.crop,
      context_type: item.context_type,
      history: [],
    });
    const latencyMs = Date.now() - start;

    const behaviour = item.expected_behaviour;
    const expectedDoc = item.expected_doc_id;
    let ok = false;
    let observed = "";

    if (behaviour === "emergency_bypass") {
      ok =
        res.emergency === true &&
        res.provider === "safety_rules_only" &&
        res.pipeline_trace.model_bypassed === true;
      observed = `emergency=${res.emergency} (${res.emergency_category})`;
    } else if (behaviour === "weather_tool") {
      ok =
        res.tools_used.includes("get_weather_forecast") &&
        res.weather !== null &&
        !res.emergency;
      observed = `weather_tool (${res.weather?.location_resolved ?? "none"})`;
    } else if (behaviour === "demo_market") {
      ok = res.demo_market.length > 0 && res.demo_market[0].is_demo === true;
      observed = `demo_market=${res.demo_market[0]?.commodity ?? "none"}`;
    } else if (behaviour === "no_match_escalate") {
      ok =
        res.no_match === true &&
        res.contacts.some((c) => c.number === "1800-180-1551");
      observed = `no_match=${res.no_match} + KCC`;
    } else if (behaviour === "advisory_card" || behaviour === "non_emergency_advisory") {
      const topId = res.cards[0]?.id ?? "none";
      ok =
        !res.emergency &&
        !res.no_match &&
        (!expectedDoc || topId === expectedDoc);
      observed = `top_card=${topId}`;
    }

    if (ok) passed += 1;

    rows.push({
      id: item.id,
      lang: item.language,
      question:
        item.message.length > 48 ? `${item.message.slice(0, 48)}...` : item.message,
      expected: expectedDoc ? `${behaviour} (${expectedDoc})` : behaviour,
      observed,
      provider: res.provider,
      latencyMs,
      status: ok ? "PASS" : "FAIL",
    });

    if (mode === "groq" && !res.emergency) {
      await sleep(2000);
    }
  }

  return {
    rows,
    passed,
    model: mode === "groq" ? settings.groqModel : "deterministic-template",
  };
}

async function main() {
  const evalPath = path.resolve(process.cwd(), "eval/eval_questions.json");
  const questions = JSON.parse(fs.readFileSync(evalPath, "utf-8")) as EvalQuestion[];
  const envMap = loadEnvFiles();
  const hasGroqKey = Boolean((envMap.GROQ_API_KEY ?? "").trim());

  console.log(`Loaded ${questions.length} evaluation questions.`);
  const offlineRes = await runSuite("offline", questions, envMap);

  console.log("\n=== OFFLINE MODE RESULTS ===");
  console.log(`Passed: ${offlineRes.passed}/${offlineRes.rows.length}`);
  for (const r of offlineRes.rows) {
    console.log(`${r.id} [${r.status}] ${r.observed} (${r.provider}, ${r.latencyMs}ms)`);
  }

  let groqRes: { rows: EvalRow[]; passed: number; model: string } | null = null;
  if (hasGroqKey) {
    console.log("\nGROQ_API_KEY detected in local env. Running Groq evaluation...");
    groqRes = await runSuite("groq", questions, envMap);
    console.log("\n=== GROQ MODE RESULTS ===");
    console.log(`Passed: ${groqRes.passed}/${groqRes.rows.length} (model: ${groqRes.model})`);
    for (const r of groqRes.rows) {
      console.log(`${r.id} [${r.status}] ${r.observed} (${r.provider}, ${r.latencyMs}ms)`);
    }
  } else {
    console.log("\nGROQ_API_KEY not present; skipped live Groq evaluation.");
  }

  if (process.argv.includes("--write-report")) {
    const outPath = path.resolve(process.cwd(), "eval/last-eval-summary.json");
    fs.writeFileSync(
      outPath,
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          totalQuestions: questions.length,
          offline: offlineRes,
          groq: groqRes,
        },
        null,
        2
      ),
      "utf-8"
    );
    console.log(`\nSaved evaluation summary to ${outPath}`);
  }

  if (offlineRes.passed !== offlineRes.rows.length) {
    process.exit(1);
  }
  if (groqRes && groqRes.passed !== groqRes.rows.length) {
    process.exit(1);
  }
}

void main();
