/**
 * Provider factory selecting OfflineProvider or GroqProvider safely.
 */

import type { Settings } from "@/server/config/settings";
import {
  ProviderConfigurationError,
  type LLMProvider,
} from "@/server/pipeline/providers/base";
import { GroqProvider } from "@/server/pipeline/providers/groq";
import { OfflineProvider } from "@/server/pipeline/providers/offline";
import type { FetchLike, WeatherTool } from "@/server/tools/weather";

export interface ProviderFactoryOptions {
  weatherTool?: WeatherTool;
  fetchFn?: FetchLike;
}

export function createProvider(
  settings: Settings,
  options: ProviderFactoryOptions = {}
): LLMProvider {
  const providerName = settings.llmProvider.trim().toLowerCase();

  if (providerName === "offline") {
    return new OfflineProvider();
  }

  if (providerName === "groq") {
    if (!settings.groqApiKey) {
      throw new ProviderConfigurationError(
        "LLM_PROVIDER is set to 'groq' but GROQ_API_KEY is missing."
      );
    }
    return new GroqProvider({
      apiKey: settings.groqApiKey,
      model: settings.groqModel,
      fastModel: settings.groqFastModel,
      guardModel: settings.groqGuardModel,
      timeoutMs: settings.groqTimeoutMs,
      weatherTool: options.weatherTool,
      fetchFn: options.fetchFn,
    });
  }

  throw new ProviderConfigurationError(
    `Unsupported LLM_PROVIDER='${settings.llmProvider}'. Supported values: 'offline' or 'groq'.`
  );
}

/**
 * Resolve the configured provider, falling back cleanly to OfflineProvider if misconfigured.
 * Guarantees the app never crashes when GROQ_API_KEY is missing.
 */
export function resolveProviderWithFallback(
  settings: Settings,
  options: ProviderFactoryOptions = {}
): { provider: LLMProvider; fallbackReason: string | null } {
  try {
    return { provider: createProvider(settings, options), fallbackReason: null };
  } catch (err) {
    return {
      provider: new OfflineProvider(),
      fallbackReason: err instanceof Error ? err.message : "Provider configuration fallback",
    };
  }
}
