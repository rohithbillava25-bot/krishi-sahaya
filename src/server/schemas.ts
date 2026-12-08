/**
 * Zod schemas for API requests, responses, knowledge entries, and pipeline stages.
 * Replaces backend/app/models/schemas.py (Pydantic) for unified TypeScript execution.
 */

import { z } from "zod";

export const OptionItemSchema = z.object({
  id: z.string(),
  label: z.string(),
});
export type OptionItem = z.infer<typeof OptionItemSchema>;

export const DistrictItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  division: z.string(),
  lat: z.number(),
  lon: z.number(),
});
export type DistrictItem = z.infer<typeof DistrictItemSchema>;

export const ContactItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  number: z.string(),
  tel_uri: z.string(),
  availability: z.string(),
  category: z.enum(["emergency", "agri"]),
  description: z.string(),
  source_url: z.string(),
});
export type ContactItem = z.infer<typeof ContactItemSchema>;

export const KnowledgeEntrySchema = z.object({
  id: z.string(),
  crop: z.string(),
  topic: z.string(),
  season: z.string(),
  region: z.string(),
  title: z.string(),
  summary: z.string(),
  steps: z.array(z.string()).min(1),
  keywords: z.array(z.string()).default([]),
  source_name: z.string(),
  source_url: z.string().url(),
  updated_date: z.string(),
  needs_verification: z.boolean().default(false),
});
export type KnowledgeEntry = z.infer<typeof KnowledgeEntrySchema>;

export const ChatHistoryItemSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().max(2000),
});
export type ChatHistoryItem = z.infer<typeof ChatHistoryItemSchema>;

export const ChatRequestSchema = z.object({
  message: z.string().describe("Farmer's question or message"),
  location: z.string().default("Mandya").describe("District or town name"),
  crop: z.string().default("general").describe("Selected crop identifier or name"),
  context_type: z
    .string()
    .default("crop_advisory")
    .describe("Selected topic / incident category"),
  history: z.array(ChatHistoryItemSchema).max(20).default([]),
});
export type ChatRequest = z.infer<typeof ChatRequestSchema>;

export const AdvisoryCardSchema = z.object({
  id: z.string(),
  title: z.string(),
  steps: z.array(z.string()),
  source_name: z.string(),
  source_url: z.string(),
  date: z.string(),
  crop: z.string(),
  topic: z.string(),
  needs_verification: z.boolean().default(false),
  verify_note: z
    .string()
    .default(
      "Verify specific recommendations and chemical doses with your local KVK / Agriculture Officer."
    ),
});
export type AdvisoryCard = z.infer<typeof AdvisoryCardSchema>;

export const WeatherDaySchema = z.object({
  date: z.string(),
  temp_min_c: z.number(),
  temp_max_c: z.number(),
  precipitation_prob_max: z.number().int(),
  precipitation_sum_mm: z.number(),
  wind_speed_max_kmh: z.number(),
});
export type WeatherDay = z.infer<typeof WeatherDaySchema>;

export const WeatherSummarySchema = z.object({
  location_resolved: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  days: z.array(WeatherDaySchema),
  farm_advice: z.string(),
  source_name: z.string().default("Open-Meteo Forecast API"),
  source_url: z.string().default("https://open-meteo.com/"),
  fetched_at: z.string(),
  cached: z.boolean().default(false),
});
export type WeatherSummary = z.infer<typeof WeatherSummarySchema>;

export const DemoMarketItemSchema = z.object({
  commodity: z.string(),
  market: z.string(),
  modal_price_inr_per_quintal: z.number().int(),
  min_price_inr_per_quintal: z.number().int(),
  max_price_inr_per_quintal: z.number().int(),
  unit: z.string().default("INR / Quintal (DEMO DATA)"),
  is_demo: z.boolean().default(true),
  disclaimer: z.string(),
});
export type DemoMarketItem = z.infer<typeof DemoMarketItemSchema>;

export const ChatResponseSchema = z.object({
  reply: z.string(),
  cards: z.array(AdvisoryCardSchema).default([]),
  contacts: z.array(ContactItemSchema).default([]),
  weather: WeatherSummarySchema.nullable().default(null),
  demo_market: z.array(DemoMarketItemSchema).default([]),
  emergency: z.boolean().default(false),
  emergency_category: z.string().nullable().default(null),
  no_match: z.boolean().default(false),
  tools_used: z.array(z.string()).default([]),
  provider: z.string(),
  disclaimer: z
    .string()
    .default(
      "Guidance is informational only. Confirm chemical doses, local varieties, and scheme deadlines with your KVK or Agriculture Officer."
    ),
  pipeline_trace: z.record(z.string(), z.unknown()).default({}),
});
export type ChatResponse = z.infer<typeof ChatResponseSchema>;

export const HealthResponseSchema = z.object({
  status: z.literal("ok"),
  provider: z.string(),
  kb_entries_loaded: z.number().int(),
  timestamp: z.string(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const MetaResponseSchema = z.object({
  districts: z.array(DistrictItemSchema),
  crops: z.array(OptionItemSchema),
  context_types: z.array(OptionItemSchema),
  contacts: z.array(ContactItemSchema),
  season: z.string().default("Rabi / Winter (December)"),
});
export type MetaResponse = z.infer<typeof MetaResponseSchema>;

export interface SafetyResult {
  blocked: boolean;
  emergency: boolean;
  category: string | null;
  reason: string | null;
  reply: string | null;
  steps: string[];
  contact_ids: string[];
}

export interface ModerationResult {
  flagged: boolean;
  category?: string | null;
  reason?: string | null;
  skipped?: boolean;
}

export interface InterpretationResult {
  topic: string;
  crop: string;
  location: string;
  needs_weather: boolean;
  needs_market_demo: boolean;
  needs_schemes: boolean;
  intent: string;
  normalized_query: string;
}

export interface RetrievedPassage {
  entry: KnowledgeEntry;
  bm25_score: number;
  boosted_score: number;
}

export interface AnswerDraft {
  reply: string;
  no_match: boolean;
  used_passage_ids: string[];
  tools_invoked?: string[];
  weather?: WeatherSummary | null;
  contacts_override?: ContactItem[] | null;
  model?: string;
}
