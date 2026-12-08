/**
 * Groq LLMProvider implementation using OpenAI-compatible Chat Completions API.
 * Supports:
 * - Optional Llama Guard moderation (meta-llama/llama-guard-4-12b) that skips silently if unavailable
 * - Native tool/function calling for get_weather_forecast and get_helpline_contacts
 * - Strict grounding system prompt forbidding hallucinated pesticides, doses, prices, or deadlines
 * - Fast model fallback (llama-3.1-8b-instant) before throwing ProviderRuntimeError for offline fallback
 */

import {
  DEFAULT_GROQ_GUARD_MODEL,
  DEFAULT_GROQ_MODEL,
  FAST_FALLBACK_GROQ_MODEL,
  GROQ_BASE_URL,
} from "@/server/config/settings";
import {
  ProviderConfigurationError,
  ProviderRuntimeError,
  type ComposeContext,
  type LLMProvider,
} from "@/server/pipeline/providers/base";
import type {
  AnswerDraft,
  ContactItem,
  ModerationResult,
  WeatherSummary,
} from "@/server/schemas";
import { getHelplineContacts } from "@/server/tools/contacts";
import { GROQ_TOOL_SCHEMAS } from "@/server/tools/registry";
import type { FetchLike, WeatherTool } from "@/server/tools/weather";

interface GroqChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: {
      name: string;
      arguments: string;
    };
  }>;
  tool_call_id?: string;
  name?: string;
}

interface GroqCompletionResponse {
  choices?: Array<{
    finish_reason?: string | null;
    message?: {
      role?: string;
      content?: string | null;
      tool_calls?: Array<{
        id: string;
        type: "function";
        function: {
          name: string;
          arguments: string;
        };
      }>;
    };
  }>;
}

export interface GroqProviderOptions {
  apiKey: string;
  model?: string;
  fastModel?: string;
  guardModel?: string;
  baseUrl?: string;
  timeoutMs?: number;
  weatherTool?: WeatherTool;
  fetchFn?: FetchLike;
  enableFastFallback?: boolean;
}

export class GroqProvider implements LLMProvider {
  readonly name = "groq";
  readonly model: string;
  readonly fastModel: string;
  readonly guardModel: string;
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly weatherTool?: WeatherTool;
  private readonly fetchFn: FetchLike;
  private readonly enableFastFallback: boolean;

  constructor(options: GroqProviderOptions) {
    const key = (options.apiKey ?? "").trim();
    if (!key) {
      throw new ProviderConfigurationError("GROQ_API_KEY is not set.");
    }
    this.apiKey = key;
    this.model = (options.model ?? "").trim() || DEFAULT_GROQ_MODEL;
    this.fastModel = (options.fastModel ?? "").trim() || FAST_FALLBACK_GROQ_MODEL;
    this.guardModel = (options.guardModel ?? "").trim() || DEFAULT_GROQ_GUARD_MODEL;
    this.baseUrl = (options.baseUrl ?? GROQ_BASE_URL).replace(/\/$/, "");
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.weatherTool = options.weatherTool;
    this.fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
    this.enableFastFallback = options.enableFastFallback ?? true;
  }

  private async postChatCompletion(
    payload: Record<string, unknown>,
    timeoutMs: number
  ): Promise<GroqCompletionResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const resp = await this.fetchFn(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!resp.ok) {
        // Never surface raw upstream body or headers to users; categorize cleanly.
        throw new ProviderRuntimeError(`Groq API returned HTTP ${resp.status}`, {
          statusCode: resp.status,
          isTimeout: false,
        });
      }

      return (await resp.json()) as GroqCompletionResponse;
    } catch (err) {
      if (err instanceof ProviderRuntimeError) {
        throw err;
      }
      if (err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError")) {
        throw new ProviderRuntimeError("Groq API request timed out", { isTimeout: true });
      }
      const msg = err instanceof Error ? err.message : "Network error";
      if (msg.toLowerCase().includes("timeout") || msg.toLowerCase().includes("timed out")) {
        throw new ProviderRuntimeError("Groq API request timed out", { isTimeout: true });
      }
      throw new ProviderRuntimeError("Groq API request failed", { isTimeout: false });
    } finally {
      clearTimeout(timer);
    }
  }

  async moderate(text: string): Promise<ModerationResult> {
    // Optional Groq Llama Guard moderation; skip silently if unavailable, errors, or times out.
    try {
      const data = await this.postChatCompletion(
        {
          model: this.guardModel,
          messages: [{ role: "user", content: text }],
          temperature: 0,
          max_tokens: 32,
        },
        Math.min(this.timeoutMs, 4000)
      );
      const raw = (data.choices?.[0]?.message?.content ?? "").trim();
      const lower = raw.toLowerCase();
      if (lower.startsWith("unsafe")) {
        const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        return {
          flagged: true,
          category: lines[1] ?? "policy_violation",
          reason: "Flagged by Groq guard moderation",
        };
      }
      // Llama Prompt Guard 2 returns a probability score in [0, 1]
      const numericScore = Number(raw);
      if (raw !== "" && Number.isFinite(numericScore) && numericScore >= 0.9) {
        return {
          flagged: true,
          category: "prompt_injection",
          reason: "Flagged by Prompt Guard moderation",
        };
      }
      return { flagged: false };
    } catch {
      return { flagged: false, skipped: true };
    }
  }

  private buildSystemPrompt(ctx: ComposeContext): string {
    const { interpretation, passages, toolResults } = ctx;

    const passageBlock =
      passages.length > 0
        ? passages
            .map((p, idx) => {
              const e = p.entry;
              return [
                `[Passage ${idx + 1} | id=${e.id}]`,
                `Title: ${e.title}`,
                `Crop: ${e.crop} | Topic: ${e.topic} | Region: ${e.region} | Season: ${e.season}`,
                `Source: ${e.source_name} | Date: ${e.updated_date} | URL: ${e.source_url}`,
                `Needs Verification: ${e.needs_verification}`,
                `Summary: ${e.summary}`,
                `Steps:\n${e.steps.map((s, i) => `  ${i + 1}. ${s}`).join("\n")}`,
              ].join("\n");
            })
            .join("\n\n")
        : "NONE (No matching verified knowledge-base passages were retrieved.)";

    const weatherBlock = toolResults.weather
      ? JSON.stringify(toolResults.weather)
      : toolResults.weatherError
        ? `Weather lookup error: ${toolResults.weatherError}`
        : "Not fetched yet.";

    const marketBlock =
      toolResults.demoMarket && toolResults.demoMarket.length > 0
        ? JSON.stringify(toolResults.demoMarket)
        : "None.";

    return [
      "You are KrishiSahaya, a practical agricultural advisory assistant for farmers in Karnataka, India.",
      "STRICT GROUNDING RULES:",
      "1. ONLY state facts present in the Retrieved Knowledge Base Passages below or in Tool Results (get_weather_forecast, get_helpline_contacts, or demo market data).",
      "2. NEVER invent pesticide/chemical names, dosages, spray concentrations, market prices, crop varieties, or government scheme deadlines.",
      "3. ALWAYS cite the exact Source Name and Date from the retrieved passages or Open-Meteo when giving advice.",
      "4. If demo market data is provided, explicitly state it is DEMO / SAMPLE DATA (not live APMC rates) and tell the farmer to verify on agmarknet.gov.in.",
      "5. If there are NO matching passages and no relevant weather/market tool results answer the question, do NOT guess or use outside general knowledge — clearly say there is no verified local match and advise the farmer to ask their local KVK / Raitha Samparka Kendra (RSK) or call the Kisan Call Centre (1800-180-1551).",
      "6. Keep the tone calm, clear, concise (2-5 short sentences or brief bullets), and farmer-friendly.",
      "7. You may call `get_weather_forecast` if the user asks about weather/rain/spraying and weather is not yet provided, or `get_helpline_contacts` for verified helpline numbers.",
      "",
      `FARMER CONTEXT: District=${interpretation.location}, Crop=${interpretation.crop}, Topic=${interpretation.topic}`,
      "",
      "RETRIEVED KNOWLEDGE BASE PASSAGES:",
      passageBlock,
      "",
      `PRE-FETCHED WEATHER CONTEXT: ${weatherBlock}`,
      `DEMO MARKET CONTEXT: ${marketBlock}`,
    ].join("\n");
  }

  private async runWithModel(modelId: string, ctx: ComposeContext): Promise<AnswerDraft> {
    const messages: GroqChatMessage[] = [
      { role: "system", content: this.buildSystemPrompt(ctx) },
    ];

    if (ctx.history && ctx.history.length > 0) {
      for (const h of ctx.history.slice(-4)) {
        messages.push({ role: h.role, content: h.content });
      }
    }

    messages.push({ role: "user", content: ctx.question });

    const toolsInvoked: string[] = [];
    let toolWeather: WeatherSummary | null = null;
    let toolContacts: ContactItem[] | null = null;

    // Up to 2 tool-calling rounds + final answer
    for (let round = 0; round < 3; round += 1) {
      const payload: Record<string, unknown> = {
        model: modelId,
        messages,
        temperature: 0.2,
        max_tokens: 1500,
      };
      if (round < 2) {
        payload.tools = GROQ_TOOL_SCHEMAS;
        payload.tool_choice = "auto";
      }

      const data = await this.postChatCompletion(payload, this.timeoutMs);
      const choice = data.choices?.[0];
      const msg = choice?.message;
      if (!msg) {
        throw new ProviderRuntimeError("Groq returned an empty completion response");
      }

      const toolCalls = msg.tool_calls ?? [];
      if (toolCalls.length > 0 && round < 2) {
        messages.push({
          role: "assistant",
          content: msg.content ?? null,
          tool_calls: toolCalls,
        });

        for (const tc of toolCalls) {
          const fnName = tc.function?.name;
          let parsedArgs: Record<string, unknown> = {};
          try {
            parsedArgs = tc.function?.arguments ? JSON.parse(tc.function.arguments) : {};
          } catch {
            parsedArgs = {};
          }

          let resultPayload: unknown = { error: `Unknown tool: ${fnName}` };

          if (fnName === "get_weather_forecast") {
            toolsInvoked.push("get_weather_forecast");
            const loc =
              typeof parsedArgs.location === "string" && parsedArgs.location.trim()
                ? parsedArgs.location.trim()
                : ctx.interpretation.location;
            const days =
              typeof parsedArgs.days === "number" ? parsedArgs.days : 3;

            if (ctx.toolResults.weather && loc.toLowerCase() === ctx.interpretation.location.toLowerCase()) {
              toolWeather = ctx.toolResults.weather;
              resultPayload = ctx.toolResults.weather;
            } else if (this.weatherTool) {
              try {
                toolWeather = await this.weatherTool.getWeatherForecast(loc, days);
                resultPayload = toolWeather;
              } catch (err) {
                resultPayload = {
                  error: err instanceof Error ? err.message : "Weather lookup failed",
                };
              }
            } else {
              resultPayload = { error: "Weather tool unavailable" };
            }
          } else if (fnName === "get_helpline_contacts") {
            toolsInvoked.push("get_helpline_contacts");
            const topic =
              typeof parsedArgs.topic === "string" && parsedArgs.topic.trim()
                ? parsedArgs.topic.trim()
                : ctx.interpretation.topic;
            toolContacts = getHelplineContacts(topic);
            resultPayload = toolContacts;
          }

          messages.push({
            role: "tool",
            tool_call_id: tc.id,
            name: fnName,
            content: JSON.stringify(resultPayload),
          });
        }
        continue;
      }

      const replyText = (msg.content ?? "").trim();
      if (!replyText) {
        throw new ProviderRuntimeError("Groq returned empty text content");
      }

      const hasWeather = Boolean(toolWeather ?? ctx.toolResults.weather);
      const hasMarket = Boolean(ctx.toolResults.demoMarket && ctx.toolResults.demoMarket.length > 0);
      const noMatch = ctx.passages.length === 0 && !hasWeather && !hasMarket;

      return {
        reply: replyText,
        no_match: noMatch,
        used_passage_ids: ctx.passages.map((p) => p.entry.id),
        tools_invoked: toolsInvoked,
        weather: toolWeather,
        contacts_override: toolContacts,
        model: modelId,
      };
    }

    throw new ProviderRuntimeError("Groq exceeded maximum tool calling rounds");
  }

  async composeAnswer(ctx: ComposeContext): Promise<AnswerDraft> {
    try {
      return await this.runWithModel(this.model, ctx);
    } catch (err) {
      const shouldRetryFast =
        this.enableFastFallback &&
        this.fastModel !== this.model &&
        err instanceof ProviderRuntimeError &&
        (err.statusCode === 429 || (err.statusCode !== undefined && err.statusCode >= 500));

      if (shouldRetryFast) {
        return await this.runWithModel(this.fastModel, ctx);
      }
      throw err;
    }
  }
}
