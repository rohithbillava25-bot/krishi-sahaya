/**
 * Shared server singletons and clean request handlers reusable by Next.js routes and Vitest tests.
 */

import { getSettings, type Settings } from "@/server/config/settings";
import { AdvisoryOrchestrator } from "@/server/pipeline/orchestrator";
import { resolveProviderWithFallback } from "@/server/pipeline/providers/factory";
import { KnowledgeRetriever } from "@/server/pipeline/retriever";
import { InMemoryRateLimiter } from "@/server/rate-limit";
import { WeatherTool, type FetchLike } from "@/server/tools/weather";

let sharedRetriever: KnowledgeRetriever | null = null;
let sharedWeatherTool: WeatherTool | null = null;
let sharedRateLimiter: InMemoryRateLimiter | null = null;

export function getSharedRetriever(): KnowledgeRetriever {
  if (!sharedRetriever) {
    sharedRetriever = KnowledgeRetriever.fromBundledKB(getSettings().retrieverMinScore);
  }
  return sharedRetriever;
}

export function getSharedWeatherTool(): WeatherTool {
  if (!sharedWeatherTool) {
    const cfg = getSettings();
    sharedWeatherTool = new WeatherTool({
      timeoutMs: cfg.weatherTimeoutMs,
      cacheTtlSeconds: cfg.weatherCacheTtlSeconds,
    });
  }
  return sharedWeatherTool;
}

export function getSharedRateLimiter(): InMemoryRateLimiter {
  if (!sharedRateLimiter) {
    const cfg = getSettings();
    sharedRateLimiter = new InMemoryRateLimiter(
      cfg.rateLimitMaxRequests,
      cfg.rateLimitWindowMs
    );
  }
  return sharedRateLimiter;
}

export function buildOrchestrator(overrides: {
  settings?: Settings;
  retriever?: KnowledgeRetriever;
  weatherTool?: WeatherTool;
  fetchFn?: FetchLike;
} = {}): AdvisoryOrchestrator {
  const settings = overrides.settings ?? getSettings();
  const retriever = overrides.retriever ?? getSharedRetriever();
  const weatherTool = overrides.weatherTool ?? getSharedWeatherTool();
  const { provider } = resolveProviderWithFallback(settings, {
    weatherTool,
    fetchFn: overrides.fetchFn,
  });

  return new AdvisoryOrchestrator({
    settings,
    retriever,
    provider,
    weatherTool,
  });
}
