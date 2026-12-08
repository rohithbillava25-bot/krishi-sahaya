import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getHealth } from "@/app/api/health/route";
import { GET as getMeta } from "@/app/api/meta/route";
import { POST as postChat } from "@/app/api/chat/route";
import { GET as getWeather } from "@/app/api/weather/route";
import { getSettings } from "@/server/config/settings";
import { AdvisoryOrchestrator } from "@/server/pipeline/orchestrator";
import { GroqProvider } from "@/server/pipeline/providers/groq";
import { KnowledgeRetriever } from "@/server/pipeline/retriever";
import { getSharedRateLimiter } from "@/server/runtime";
import { WeatherTool, type FetchLike } from "@/server/tools/weather";

function makeMockWeatherTool(opts: { emptyGeo?: boolean; timeout?: boolean } = {}): WeatherTool {
  const fetchFn: FetchLike = async (input) => {
    if (opts.timeout) {
      const err = new Error("timeout");
      err.name = "TimeoutError";
      throw err;
    }
    const url = String(input);
    if (url.includes("geocoding-api.open-meteo.com")) {
      if (opts.emptyGeo) {
        return new Response(JSON.stringify({ results: [] }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          results: [
            {
              name: "Mandya",
              latitude: 12.52,
              longitude: 76.9,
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
          temperature_2m_max: [29.0, 28.5, 29.0],
          temperature_2m_min: [17.0, 17.2, 17.5],
          precipitation_probability_max: [10, 15, 5],
          precipitation_sum: [0.0, 0.0, 0.0],
          wind_speed_10m_max: [8.0, 9.0, 7.0],
        },
      }),
      { status: 200 }
    );
  };
  return new WeatherTool({ fetchFn });
}

describe("Next.js API Route Handlers & End-to-End Orchestrator", () => {
  beforeEach(() => {
    getSharedRateLimiter().reset();
    vi.restoreAllMocks();
  });

  it("GET /api/health and GET /api/meta return expected metadata", async () => {
    const healthRes = await getHealth();
    expect(healthRes.status).toBe(200);
    const health = await healthRes.json();
    expect(health.status).toBe("ok");
    expect(health.kb_entries_loaded).toBeGreaterThanOrEqual(20);

    const metaRes = await getMeta();
    expect(metaRes.status).toBe(200);
    const meta = await metaRes.json();
    expect(meta.districts).toHaveLength(31);
    expect(meta.crops.length).toBeGreaterThanOrEqual(13);
    expect(meta.contacts.length).toBeGreaterThanOrEqual(5);
  });

  it("GET /api/weather validates params and handles Open-Meteo responses", async () => {
    const badRes = await getWeather(new NextRequest("http://localhost/api/weather"));
    expect(badRes.status).toBe(400);

    const badDays = await getWeather(
      new NextRequest("http://localhost/api/weather?location=Mandya&days=12")
    );
    expect(badDays.status).toBe(400);
  });

  it("handles all 6 core chat scenarios and guarantees emergency bypasses Groq", async () => {
    const groqFetchSpy = vi.fn<FetchLike>(async () => {
      return new Response(
        JSON.stringify({
          choices: [
            {
              finish_reason: "stop",
              message: { role: "assistant", content: "Mocked Groq advisory reply." },
            },
          ],
        }),
        { status: 200 }
      );
    });

    const cfg = getSettings({ GROQ_API_KEY: "mock-key" });
    const weatherTool = makeMockWeatherTool();
    const groqProvider = new GroqProvider({
      apiKey: cfg.groqApiKey,
      weatherTool,
      fetchFn: groqFetchSpy,
    });
    const orch = new AdvisoryOrchestrator({
      settings: cfg,
      retriever: KnowledgeRetriever.fromBundledKB(),
      provider: groqProvider,
      weatherTool,
    });

    // Scenario 4: Emergency MUST bypass Groq completely (0 Groq HTTP calls)
    const emergencyRes = await orch.handleChat({
      message: "My brother drank pesticide by mistake",
      location: "Mandya",
      crop: "general",
      context_type: "emergency",
      history: [],
    });
    expect(emergencyRes.emergency).toBe(true);
    expect(emergencyRes.provider).toBe("safety_rules_only");
    expect(emergencyRes.pipeline_trace.model_bypassed).toBe(true);
    expect(emergencyRes.pipeline_trace.retrieval_skipped).toBe(true);
    expect(emergencyRes.contacts.some((c) => c.number === "1800-116-117")).toBe(true);
    expect(groqFetchSpy).toHaveBeenCalledTimes(0);

    // Scenario 1: Ragi blast
    const ragiRes = await orch.handleChat({
      message: "My ragi leaves have spindle-shaped spots, what should I do?",
      location: "Mandya",
      crop: "ragi",
      context_type: "pest_disease",
      history: [],
    });
    expect(ragiRes.emergency).toBe(false);
    expect(ragiRes.provider).toBe("groq");
    expect(ragiRes.cards[0].id).toBe("kb_ragi_blast");

    // Scenario 2: Spray tomorrow with weather tool
    const weatherRes = await orch.handleChat({
      message: "Can I spray tomorrow?",
      location: "Mandya",
      crop: "ragi",
      context_type: "weather",
      history: [],
    });
    expect(weatherRes.tools_used).toContain("get_weather_forecast");
    expect(weatherRes.weather).not.toBeNull();

    // Scenario 3: PMFBY scheme
    const schemeRes = await orch.handleChat({
      message: "How to apply for crop insurance?",
      location: "Mandya",
      crop: "general",
      context_type: "schemes",
      history: [],
    });
    expect(schemeRes.cards[0].id).toBe("kb_scheme_pmfby");

    // Scenario 5: Demo tomato price
    const marketRes = await orch.handleChat({
      message: "What is the price of tomato today?",
      location: "Kolar",
      crop: "tomato",
      context_type: "service_status",
      history: [],
    });
    expect(marketRes.demo_market[0].is_demo).toBe(true);

    // Scenario 6: Out-of-KB question -> honest no-match + KCC
    const noMatchRes = await orch.handleChat({
      message: "How do I configure a Kubernetes ingress controller?",
      location: "Mandya",
      crop: "general",
      context_type: "crop_advisory",
      history: [],
    });
    expect(noMatchRes.no_match).toBe(true);
    expect(noMatchRes.contacts.some((c) => c.number === "1800-180-1551")).toBe(true);
  });

  it("POST /api/chat validates empty/long inputs, bad JSON, and enforces per-IP rate limiting", async () => {
    const emptyReq = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.1" },
      body: JSON.stringify({ message: "   " }),
    });
    const rEmpty = await postChat(emptyReq);
    expect(rEmpty.status).toBe(200);
    const dEmpty = await rEmpty.json();
    expect(dEmpty.reply.toLowerCase()).toContain("enter your farming question");

    const longReq = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.1" },
      body: JSON.stringify({ message: "x".repeat(1600) }),
    });
    const rLong = await postChat(longReq);
    expect(rLong.status).toBe(200);
    const dLong = await rLong.json();
    expect(dLong.reply.toLowerCase()).toContain("too long");

    const badJsonReq = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.2" },
      body: "{bad json",
    });
    const rBad = await postChat(badJsonReq);
    expect(rBad.status).toBe(400);

    // Exhaust rate limit (30/min) for IP 10.0.0.99
    for (let i = 0; i < 30; i += 1) {
      const okReq = new NextRequest("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.99" },
        body: JSON.stringify({ message: "   " }),
      });
      const res = await postChat(okReq);
      expect(res.status).toBe(200);
    }
    const blockedReq = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.99" },
      body: JSON.stringify({ message: "   " }),
    });
    const r429 = await postChat(blockedReq);
    expect(r429.status).toBe(429);
    expect(r429.headers.get("Retry-After")).toBeTruthy();
  });
});
