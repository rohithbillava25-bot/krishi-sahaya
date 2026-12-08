/**
 * Deterministic query interpretation: crop, location, topic, and tool intent extraction.
 */

import { KARNATAKA_DISTRICTS } from "@/server/config/metadata";
import type { InterpretationResult } from "@/server/schemas";

export const CROP_ALIASES: Record<string, string[]> = {
  ragi: ["ragi", "finger millet", "fingermillet", "eleusine"],
  paddy: ["paddy", "rice", "bhatta", "dhan"],
  maize: ["maize", "corn", "makka", "musukina jola"],
  jowar: ["jowar", "sorghum", "jola", "cholam"],
  wheat: ["wheat", "godhi", "gehu"],
  chickpea: ["chickpea", "bengal gram", "chana", "kadale", "gram"],
  groundnut: ["groundnut", "peanut", "kadlekayi", "moongphali"],
  sunflower: ["sunflower", "suryakanthi", "surajmukhi"],
  tomato: ["tomato", "tamatar"],
  onion: ["onion", "eerulli", "pyaz"],
  sugarcane: ["sugarcane", "sugar cane", "kabbu", "ganna"],
  arecanut: ["arecanut", "areca", "betel nut", "adike", "supari"],
  coffee: ["coffee", "arabica", "robusta", "kaapi"],
};

export const DISTRICT_ALIASES: Record<string, string> = {
  bangalore: "Bengaluru Urban",
  bengaluru: "Bengaluru Urban",
  "bangalore rural": "Bengaluru Rural",
  mysore: "Mysuru",
  gulbarga: "Kalaburagi",
  bijapur: "Vijayapura",
  belgaum: "Belagavi",
  shimoga: "Shivamogga",
  tumkur: "Tumakuru",
  bellary: "Ballari",
  chikmagalur: "Chikkamagaluru",
  mangalore: "Dakshina Kannada",
  mangaluru: "Dakshina Kannada",
  hubli: "Dharwad",
  hubballi: "Dharwad",
  hospet: "Vijayanagara",
  hosapete: "Vijayanagara",
  karwar: "Uttara Kannada",
  coorg: "Kodagu",
  madikeri: "Kodagu",
};

const WEATHER_KEYWORDS =
  /\b(weather|rain|rainy|rainfall|forecast|spray|spraying|wind|temperature|humidity|irrigate|irrigation|harvest\s+tomorrow|male|hawa|barish)\b/i;

const MARKET_KEYWORDS =
  /\b(price|prices|rate|rates|mandi|apmc|market|bajar|bele|quintal|cost\s+of|service\s+status)\b/i;

const SCHEME_KEYWORDS =
  /\b(scheme|schemes|insurance|pmfby|pm-kisan|pmkisan|kcc|kisan\s+credit|loan|subsidy|yojana|yojane|vime|bele\s+vime|compensation|soil\s+health\s+card)\b/i;

const PEST_KEYWORDS =
  /\b(pest|pests|disease|spot|spots|spindle|blast|blight|wilt|borer|armyworm|aphid|whitefly|curl|rust|tikka|fungus|insect|yellowing|rot|koleroga|rooga|keeda)\b/i;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function detectCrop(textLower: string, fallbackCrop: string): string {
  for (const [cropId, aliases] of Object.entries(CROP_ALIASES)) {
    for (const alias of aliases) {
      const pattern = new RegExp(`\\b${escapeRegex(alias)}\\b`);
      if (pattern.test(textLower)) {
        return cropId;
      }
    }
  }
  return fallbackCrop || "general";
}

function detectLocation(text: string, fallbackLocation: string): string {
  const textLower = text.toLowerCase();
  for (const d of KARNATAKA_DISTRICTS) {
    const pattern = new RegExp(`\\b${escapeRegex(d.name.toLowerCase())}\\b`);
    if (pattern.test(textLower)) {
      return d.name;
    }
  }
  for (const [alias, canonical] of Object.entries(DISTRICT_ALIASES)) {
    const pattern = new RegExp(`\\b${escapeRegex(alias)}\\b`);
    if (pattern.test(textLower)) {
      return canonical;
    }
  }

  const inMatch = /\bin\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/.exec(text);
  if (inMatch) {
    const candidate = inMatch[1].trim();
    if (!["december", "rabi", "kharif", "winter", "karnataka", "india"].includes(candidate.toLowerCase())) {
      return candidate;
    }
  }

  return (fallbackLocation || "Mandya").trim() || "Mandya";
}

export function interpretQuery(
  message: string,
  location = "Mandya",
  crop = "general",
  contextType = "crop_advisory"
): InterpretationResult {
  const cleaned = (message ?? "").trim();
  const lower = cleaned.toLowerCase();

  const detectedCrop = detectCrop(lower, crop);
  const detectedLocation = detectLocation(cleaned, location);

  const needsWeather = WEATHER_KEYWORDS.test(lower) || contextType === "weather";
  const needsMarketDemo = MARKET_KEYWORDS.test(lower) || contextType === "service_status";
  const needsSchemes = SCHEME_KEYWORDS.test(lower) || contextType === "schemes";
  const isPest = PEST_KEYWORDS.test(lower) || contextType === "pest_disease";

  let topic: string;
  let intent: string;

  if (needsMarketDemo) {
    topic = "service_status";
    intent = "market_price_demo";
  } else if (needsSchemes && !isPest) {
    topic = "schemes";
    intent = "scheme_guidance";
  } else if (isPest) {
    topic = "pest_disease";
    intent = "pest_management";
  } else if (needsWeather) {
    topic = "weather";
    intent = "weather_spray_decision";
  } else {
    topic = contextType || "crop_advisory";
    intent = "general_advisory";
  }

  return {
    topic,
    crop: detectedCrop,
    location: detectedLocation,
    needs_weather: needsWeather,
    needs_market_demo: needsMarketDemo,
    needs_schemes: needsSchemes,
    intent,
    normalized_query: cleaned,
  };
}
