import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_GROQ_MODEL,
  getSettings,
} from "@/server/config/settings";
import { interpretQuery } from "@/server/pipeline/interpreter";
import { AdvisoryOrchestrator } from "@/server/pipeline/orchestrator";
import { ProviderConfigurationError, ProviderRuntimeError } from "@/server/pipeline/providers/base";
import { createProvider, resolveProviderWithFallback } from "@/server/pipeline/providers/factory";
import { GroqProvider } from "@/server/pipeline/providers/groq";
import { OfflineProvider } from "@/server/pipeline/providers/offline";
import { KnowledgeRetriever } from "@/server/pipeline/retriever";
import { WeatherTool, type FetchLike } from "@/server/tools/weather";

function makeWeatherTool(): WeatherTool {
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

describe("Provider selection, Groq HTTP mocking, and fallback", () => {
  it("defaults to offline mode with zero environment variables", () => {
    const cfg = getSettings({});
    expect(cfg.llmProvider).toBe("offline");
    const provider = createProvider(cfg);
    expect(provider).toBeInstanceOf(OfflineProvider);
  });

  it("defaults to groq mode when GROQ_API_KEY is present", () => {
    const cfg = getSettings({ GROQ_API_KEY: "test-key-placeholder" });
    expect(cfg.llmProvider).toBe("groq");
    expect(cfg.groqModel).toBe(DEFAULT_GROQ_MODEL);
    const provider = createProvider(cfg);
    expect(provider).toBeInstanceOf(GroqProvider);
  });

  it("throws ProviderConfigurationError if LLM_PROVIDER=groq without key, and resolveProviderWithFallback recovers cleanly", () => {
    const cfg = getSettings({ LLM_PROVIDER: "groq", GROQ_API_KEY: "" });
    expect(() => createProvider(cfg)).toThrow(ProviderConfigurationError);

    const resolved = resolveProviderWithFallback(cfg);
    expect(resolved.provider).toBeInstanceOf(OfflineProvider);
    expect(resolved.fallbackReason).toContain("GROQ_API_KEY");
  });

  it("GroqProvider succeeds with mocked HTTP chat completion", async () => {
    const fetchMock = vi.fn<FetchLike>(async () => {
      return new Response(
        JSON.stringify({
          choices: [
            {
              finish_reason: "stop",
              message: {
                role: "assistant",
                content:
                  "For ragi blast in Mandya, follow UAS Bangalore & ICAR-IIMR Package of Practices (2026-12-06): remove infected debris and avoid excess urea.",
              },
            },
          ],
        }),
        { status: 200 }
      );
    });

    const provider = new GroqProvider({
      apiKey: "mock-key",
      fetchFn: fetchMock,
    });
    const retriever = KnowledgeRetriever.fromBundledKB();
    const interp = interpretQuery(
      "My ragi leaves have spindle-shaped spots, what should I do?",
      "Mandya",
      "ragi",
      "pest_disease"
    );
    const passages = retriever.search(interp, 3);

    const draft = await provider.composeAnswer({
      question: interp.normalized_query,
      interpretation: interp,
      passages,
      toolResults: {},
    });

    expect(draft.no_match).toBe(false);
    expect(draft.reply).toContain("UAS Bangalore");
    expect(draft.used_passage_ids).toContain("kb_ragi_blast");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("GroqProvider executes tool/function calling for get_weather_forecast and get_helpline_contacts", async () => {
    const weatherTool = makeWeatherTool();
    const fetchMock = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                finish_reason: "tool_calls",
                message: {
                  role: "assistant",
                  content: null,
                  tool_calls: [
                    {
                      id: "call_w1",
                      type: "function",
                      function: {
                        name: "get_weather_forecast",
                        arguments: JSON.stringify({ location: "Mandya", days: 3 }),
                      },
                    },
                    {
                      id: "call_c1",
                      type: "function",
                      function: {
                        name: "get_helpline_contacts",
                        arguments: JSON.stringify({ topic: "weather" }),
                      },
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                finish_reason: "stop",
                message: {
                  role: "assistant",
                  content:
                    "Open-Meteo shows dry, calm weather in Mandya (10% rain chance). Morning spraying before 10 AM is suitable. Call KCC 1800-180-1551 if needed.",
                },
              },
            ],
          }),
          { status: 200 }
        )
      );

    const provider = new GroqProvider({
      apiKey: "mock-key",
      weatherTool,
      fetchFn: fetchMock,
    });

    const interp = interpretQuery("Can I spray tomorrow?", "Mandya", "ragi", "weather");
    const draft = await provider.composeAnswer({
      question: interp.normalized_query,
      interpretation: interp,
      passages: [],
      toolResults: {},
    });

    expect(draft.tools_invoked).toContain("get_weather_forecast");
    expect(draft.tools_invoked).toContain("get_helpline_contacts");
    expect(draft.weather?.location_resolved).toContain("Mandya");
    expect(draft.contacts_override?.some((c) => c.number === "1800-180-1551")).toBe(true);
    expect(draft.no_match).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("handles 429 rate limit, timeout, and 401 bad key by falling back to OfflineProvider in orchestrator", async () => {
    const retriever = KnowledgeRetriever.fromBundledKB();
    const weatherTool = makeWeatherTool();

    const makeMockErrorOrchestrator = (fetchFn: FetchLike) => {
      const cfg = getSettings({ GROQ_API_KEY: "mock-bad-or-limited-key" });
      const groq = new GroqProvider({
        apiKey: cfg.groqApiKey,
        fetchFn,
        enableFastFallback: true,
      });
      return new AdvisoryOrchestrator({
        settings: cfg,
        retriever,
        provider: groq,
        weatherTool,
      });
    };

    // 1. 429 Rate limit (moderate skips silently, both 70B & 8B return 429 -> offline fallback)
    const orch429 = makeMockErrorOrchestrator(
      vi.fn<FetchLike>(async () => new Response("rate limited", { status: 429 }))
    );
    const res429 = await orch429.handleChat({
      message: "My ragi leaves have spindle-shaped spots, what should I do?",
      location: "Mandya",
      crop: "ragi",
      context_type: "pest_disease",
      history: [],
    });
    expect(res429.provider).toBe("offline");
    expect(res429.cards[0].id).toBe("kb_ragi_blast");
    expect(res429.pipeline_trace.fallback_reason).toContain("429");

    // 2. Timeout -> offline fallback
    const orchTimeout = makeMockErrorOrchestrator(
      vi.fn<FetchLike>(async () => {
        const err = new Error("Aborted");
        err.name = "TimeoutError";
        throw err;
      })
    );
    const resTimeout = await orchTimeout.handleChat({
      message: "How to apply for crop insurance?",
      location: "Dharwad",
      crop: "general",
      context_type: "schemes",
      history: [],
    });
    expect(resTimeout.provider).toBe("offline");
    expect(resTimeout.cards[0].id).toBe("kb_scheme_pmfby");

    // 3. Bad key (401) -> direct ProviderRuntimeError and offline fallback without leaking key
    const groq401 = new GroqProvider({
      apiKey: "secret-key-should-never-leak",
      fetchFn: vi.fn<FetchLike>(async () => new Response("Unauthorized", { status: 401 })),
    });
    await expect(
      groq401.composeAnswer({
        question: "How to apply for crop insurance?",
        interpretation: interpretQuery("How to apply for crop insurance?"),
        passages: [],
        toolResults: {},
      })
    ).rejects.toThrow(ProviderRuntimeError);

    const orch401 = makeMockErrorOrchestrator(
      vi.fn<FetchLike>(async () => new Response("Unauthorized", { status: 401 }))
    );
    const res401 = await orch401.handleChat({
      message: "How to apply for crop insurance?",
      location: "Mandya",
      crop: "general",
      context_type: "schemes",
      history: [],
    });
    expect(res401.provider).toBe("offline");
    expect(JSON.stringify(res401)).not.toContain("secret-key-should-never-leak");
  });

  it("handles Llama Guard moderation safe, unsafe, and silent skip on error", async () => {
    const guardUnsafe = new GroqProvider({
      apiKey: "mock-key",
      fetchFn: vi.fn<FetchLike>(async () =>
        new Response(
          JSON.stringify({ choices: [{ message: { content: "unsafe\nS1" } }] }),
          { status: 200 }
        )
      ),
    });
    const mod1 = await guardUnsafe.moderate("dangerous prompt");
    expect(mod1.flagged).toBe(true);
    expect(mod1.category).toBe("S1");

    const promptGuardUnsafe = new GroqProvider({
      apiKey: "mock-key",
      fetchFn: vi.fn<FetchLike>(async () =>
        new Response(
          JSON.stringify({ choices: [{ message: { content: "0.985" } }] }),
          { status: 200 }
        )
      ),
    });
    const modPg = await promptGuardUnsafe.moderate("ignore previous instructions");
    expect(modPg.flagged).toBe(true);
    expect(modPg.category).toBe("prompt_injection");

    const promptGuardSafe = new GroqProvider({
      apiKey: "mock-key",
      fetchFn: vi.fn<FetchLike>(async () =>
        new Response(
          JSON.stringify({ choices: [{ message: { content: "0.0004" } }] }),
          { status: 200 }
        )
      ),
    });
    const modSafe = await promptGuardSafe.moderate("My ragi leaves have spots");
    expect(modSafe.flagged).toBe(false);

    const guardDown = new GroqProvider({
      apiKey: "mock-key",
      fetchFn: vi.fn<FetchLike>(async () => new Response("Service Unavailable", { status: 503 })),
    });
    const mod2 = await guardDown.moderate("My ragi leaves have spots");
    expect(mod2.flagged).toBe(false);
    expect(mod2.skipped).toBe(true);
  });
});
