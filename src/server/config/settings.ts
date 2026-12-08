/**
 * Runtime settings loaded from server-only environment variables.
 * Never exposed to browser clients; works with zero env vars in offline mode.
 */

export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";
export const FAST_FALLBACK_GROQ_MODEL = "openai/gpt-oss-20b";
export const DEFAULT_GROQ_GUARD_MODEL = "meta-llama/llama-prompt-guard-2-86m";
export const GROQ_BASE_URL = "https://api.groq.com/openai/v1";

export type ProviderMode = "offline" | "groq";

export interface Settings {
  appName: string;
  appVersion: string;
  llmProvider: string;
  groqApiKey: string;
  groqModel: string;
  groqFastModel: string;
  groqGuardModel: string;
  groqTimeoutMs: number;
  maxMessageChars: number;
  maxHistoryItems: number;
  weatherTimeoutMs: number;
  weatherCacheTtlSeconds: number;
  retrieverTopK: number;
  retrieverMinScore: number;
  rateLimitMaxRequests: number;
  rateLimitWindowMs: number;
}

export function getSettings(env: Record<string, string | undefined> = process.env): Settings {
  const groqApiKey = (env.GROQ_API_KEY ?? "").trim();
  const explicitProvider = (env.LLM_PROVIDER ?? "").trim().toLowerCase();
  const llmProvider = explicitProvider || (groqApiKey ? "groq" : "offline");
  const groqModel = (env.GROQ_MODEL ?? "").trim() || DEFAULT_GROQ_MODEL;
  const groqFastModel = (env.GROQ_FAST_MODEL ?? "").trim() || FAST_FALLBACK_GROQ_MODEL;
  const groqGuardModel = (env.GROQ_GUARD_MODEL ?? "").trim() || DEFAULT_GROQ_GUARD_MODEL;

  return {
    appName: "KrishiSahaya Agriculture Advisory API",
    appVersion: "2.0.0-groq",
    llmProvider,
    groqApiKey,
    groqModel,
    groqFastModel,
    groqGuardModel,
    groqTimeoutMs: 15_000,
    maxMessageChars: 1500,
    maxHistoryItems: 10,
    weatherTimeoutMs: 5_000,
    weatherCacheTtlSeconds: 600,
    retrieverTopK: 3,
    retrieverMinScore: 5.0,
    rateLimitMaxRequests: 30,
    rateLimitWindowMs: 60_000,
  };
}
