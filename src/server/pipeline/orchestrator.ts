/**
 * Main 6-stage pipeline orchestrator:
 *   1. Deterministic safety screen (emergencies bypass moderation, retrieval, and model)
 *   2. Optional provider moderation (Groq Llama Guard 4; skips silently if unavailable)
 *   3. Query interpretation (crop, district, topic, tool flags)
 *   4. BM25 knowledge base retrieval
 *   5. Live weather & demo market / helpline tools
 *   6. Grounded answer composition with automatic fallback to OfflineProvider
 */

import { getContactsByIds } from "@/server/config/contacts";
import type { Settings } from "@/server/config/settings";
import { interpretQuery } from "@/server/pipeline/interpreter";
import type { LLMProvider, ToolResultsBundle } from "@/server/pipeline/providers/base";
import { OfflineProvider } from "@/server/pipeline/providers/offline";
import type { KnowledgeRetriever } from "@/server/pipeline/retriever";
import { screenMessage } from "@/server/pipeline/safety";
import type {
  AdvisoryCard,
  AnswerDraft,
  ChatRequest,
  ChatResponse,
  DemoMarketItem,
  WeatherSummary,
} from "@/server/schemas";
import { getHelplineContacts } from "@/server/tools/contacts";
import { getMandiPricesDemo } from "@/server/tools/demo-market";
import { type WeatherTool } from "@/server/tools/weather";

export class AdvisoryOrchestrator {
  private readonly settings: Settings;
  private readonly retriever: KnowledgeRetriever;
  private readonly provider: LLMProvider;
  private readonly weatherTool: WeatherTool;
  private readonly offlineFallback = new OfflineProvider();

  constructor(options: {
    settings: Settings;
    retriever: KnowledgeRetriever;
    provider: LLMProvider;
    weatherTool: WeatherTool;
  }) {
    this.settings = options.settings;
    this.retriever = options.retriever;
    this.provider = options.provider;
    this.weatherTool = options.weatherTool;
  }

  async handleChat(request: ChatRequest): Promise<ChatResponse> {
    // Stage 1: Deterministic Safety Screen (never calls LLM for emergencies)
    const safety = screenMessage(request.message, this.settings.maxMessageChars);
    if (safety.blocked) {
      const contacts = getContactsByIds(safety.contact_ids);
      const effectiveProvider = safety.emergency ? "safety_rules_only" : this.provider.name;
      const trace: Record<string, unknown> = {
        safety: {
          blocked: true,
          emergency: safety.emergency,
          category: safety.category,
          reason: safety.reason,
        },
        model_bypassed: true,
        retrieval_skipped: true,
        provider: effectiveProvider,
      };

      const cards: AdvisoryCard[] = [];
      if (safety.emergency && safety.steps.length > 0) {
        cards.push({
          id: `emergency_${safety.category ?? "alert"}`,
          title: "Immediate Emergency Steps",
          steps: safety.steps,
          source_name: "Government of India Emergency Services",
          source_url: "https://112.gov.in/",
          date: "2026-12-06",
          crop: "general",
          topic: "emergency",
          needs_verification: false,
          verify_note: "Seek in-person medical or emergency help immediately.",
        });
      }

      return {
        reply: safety.reply ?? "Please contact emergency services immediately.",
        cards,
        contacts,
        weather: null,
        demo_market: [],
        emergency: safety.emergency,
        emergency_category: safety.category,
        no_match: false,
        tools_used: ["safety_screen"],
        provider: effectiveProvider,
        disclaimer:
          "Guidance is informational only. Confirm chemical doses, local varieties, and scheme deadlines with your KVK or Agriculture Officer.",
        pipeline_trace: trace,
      };
    }

    // Stage 2: Optional Provider Moderation Hook (Llama Guard skips silently on error/unavailable)
    const moderation = await this.provider.moderate(request.message);
    if (moderation.flagged) {
      const contacts = getContactsByIds(["kisan_call_centre"]);
      const trace: Record<string, unknown> = {
        safety: { blocked: false, emergency: false },
        moderation: { flagged: true, category: moderation.category ?? null },
      };
      return {
        reply:
          "I cannot assist with that request. Please ask a farming, weather, or scheme question.",
        cards: [],
        contacts,
        weather: null,
        demo_market: [],
        emergency: false,
        emergency_category: null,
        no_match: false,
        tools_used: ["moderation"],
        provider: this.provider.name,
        disclaimer:
          "Guidance is informational only. Confirm chemical doses, local varieties, and scheme deadlines with your KVK or Agriculture Officer.",
        pipeline_trace: trace,
      };
    }

    // Stage 3: Query Interpretation
    const interp = interpretQuery(
      request.message,
      request.location,
      request.crop,
      request.context_type
    );

    // Stage 4: Knowledge Base Retrieval
    const passages = this.retriever.search(interp, this.settings.retrieverTopK);

    // Stage 5: Live & Demo Tools
    const toolsUsed: string[] = [];
    const toolResults: ToolResultsBundle = {};
    let weatherSummary: WeatherSummary | null = null;
    let demoMarket: DemoMarketItem[] = [];

    if (interp.needs_weather) {
      toolsUsed.push("get_weather_forecast");
      try {
        weatherSummary = await this.weatherTool.getWeatherForecast(interp.location, 3);
        toolResults.weather = weatherSummary;
      } catch (err) {
        toolResults.weatherError = err instanceof Error ? err.message : "Weather lookup failed";
      }
    }

    if (interp.needs_market_demo) {
      toolsUsed.push("get_service_or_mandi_demo");
      demoMarket = getMandiPricesDemo(interp.crop, interp.location);
      toolResults.demoMarket = demoMarket;
    }

    toolsUsed.push("get_helpline_contacts");
    let contacts = getHelplineContacts(interp.topic);
    toolResults.contacts = contacts;

    // Stage 6: Answer Composition with Automatic Fallback to OfflineProvider
    let draft: AnswerDraft;
    let actualProvider = this.provider.name;
    let fallbackReason: string | null = null;

    try {
      draft = await this.provider.composeAnswer({
        question: request.message,
        interpretation: interp,
        passages,
        toolResults,
        history: request.history,
      });
    } catch (err) {
      actualProvider = this.offlineFallback.name;
      fallbackReason = err instanceof Error ? err.message : "Provider unavailable";
      draft = await this.offlineFallback.composeAnswer({
        question: request.message,
        interpretation: interp,
        passages,
        toolResults,
        history: request.history,
      });
    }

    if (!weatherSummary && draft.weather) {
      weatherSummary = draft.weather;
    }
    if (draft.contacts_override && draft.contacts_override.length > 0) {
      contacts = draft.contacts_override;
    }
    if (draft.tools_invoked) {
      for (const toolName of draft.tools_invoked) {
        if (!toolsUsed.includes(toolName)) {
          toolsUsed.push(toolName);
        }
      }
    }

    const cards: AdvisoryCard[] = passages.map((p) => ({
      id: p.entry.id,
      title: p.entry.title,
      steps: p.entry.steps,
      source_name: p.entry.source_name,
      source_url: p.entry.source_url,
      date: p.entry.updated_date,
      crop: p.entry.crop,
      topic: p.entry.topic,
      needs_verification: p.entry.needs_verification,
      verify_note:
        "Verify specific recommendations and chemical doses with your local KVK / Agriculture Officer.",
    }));

    const trace: Record<string, unknown> = {
      safety: { blocked: false, emergency: false },
      moderation: moderation.skipped
        ? { skipped: true }
        : { flagged: false },
      interpretation: {
        crop: interp.crop,
        location: interp.location,
        topic: interp.topic,
        intent: interp.intent,
        needs_weather: interp.needs_weather,
        needs_market_demo: interp.needs_market_demo,
      },
      retrieval: passages.map((p) => ({
        id: p.entry.id,
        bm25_score: p.bm25_score,
        boosted_score: p.boosted_score,
      })),
      tools_used: toolsUsed,
      provider: actualProvider,
      ...(draft.model ? { model: draft.model } : {}),
      ...(fallbackReason ? { fallback_reason: fallbackReason } : {}),
      no_match: draft.no_match,
    };

    return {
      reply: draft.reply,
      cards,
      contacts,
      weather: weatherSummary,
      demo_market: demoMarket,
      emergency: false,
      emergency_category: null,
      no_match: draft.no_match,
      tools_used: toolsUsed,
      provider: actualProvider,
      disclaimer:
        "Guidance is informational only. Confirm chemical doses, local varieties, and scheme deadlines with your KVK or Agriculture Officer.",
      pipeline_trace: trace,
    };
  }
}
