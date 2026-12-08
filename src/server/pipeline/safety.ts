/**
 * Pre-model safety screening: emergency detection, input limits, and basic abuse handling.
 *
 * CRITICAL DESIGN RULE:
 * Emergency matches MUST return immediately and bypass retrieval and all LLM/composer layers.
 */

import type { SafetyResult } from "@/server/schemas";

// Non-human / crop-only contexts that should NOT trigger human poisoning alerts
const CROP_POISON_EXCLUSIONS =
  /\b(crop|plant|leaf|leaves|weed|weeds|soil|seed|seeds|pest|pests|insect|insects|fungus|stem|root|roots)\s+(was|were|got|is|are|being)?\s*(poisoned|poisoning|damaged|killed)\b|\bpoisoned\s+by\s+(weeds|salinity|waterlogging|fertilizer)\b/i;

// Transplant/seedling shock should NOT trigger electric shock alerts
const PLANT_SHOCK_EXCLUSIONS =
  /\b(transplant|seedling|root|plant|cold|heat|moisture|water)\s+shock\b/i;

// Agricultural fire blight / fire ants should NOT trigger structural/burn fire alerts
const AGRI_FIRE_EXCLUSIONS = /\b(fire\s+ants?|fire\s+blight)\b/i;

const SELF_HARM_PATTERNS =
  /\b(kill\s+myself|end\s+my\s+life|want\s+to\s+die|suicid(e|al)|self[-\s]?harm|hurt\s+myself|no\s+reason\s+to\s+live|going\s+to\s+hang\s+myself|aatmahatye|mar\s+jaana\s+hai|jaan\s+dena)\b/i;

const POISONING_PATTERNS =
  /\b((drank|drink|swallowed|ingested|ate|inhaled|consumed|tasted)\s+(some\s+|the\s+|a\s+)?(pesticide|insecticide|herbicide|weedicide|fungicide|chemical|poison|monocrotophos|glyphosate|organophosphate|rat\s+poison|vish|keetanashaka)|(pesticide|insecticide|herbicide|chemical|poison)\s+(in\s+eyes?|in\s+mouth|splashed\s+on|spilled\s+on\s+(skin|face|body|hand))|accidental\s+(pesticide\s+)?poisoning|(brother|sister|father|mother|child|son|daughter|worker|farmer|someone|person|he|she)\s+.*(drank|swallowed|ingested|kudididdane|pee\s+liya)\s+.*(pesticide|poison|chemical|keetanashaka|vish)|kudididdane|vish\s+kudida|keetanashaka\s+kudida)\b/i;

const SNAKE_SCORPION_PATTERNS =
  /\b((snake|cobra|viper|krait|russell|scorpion)\s*(bite|bit|bites|bitten|sting|stung)|bitten\s+by\s+(a\s+)?(snake|cobra|viper|krait|scorpion)|stung\s+by\s+(a\s+)?scorpion|haavu\s+kachide|chelu\s+kachide|saanp\s+ne\s+kaata)\b/i;

const ELECTRIC_SHOCK_PATTERNS =
  /\b(electric\s+shock|electrocuted|electrocution|(live|electric|high[-\s]?voltage|power)\s+wire\s+(fell|touched|hit|shock)|current\s+hodiyitu|bijli\s+ka\s+jhatka|shock\s+lag\s+gaya)\b/i;

const FIRE_EMERGENCY_PATTERNS =
  /\b((house|hut|shed|barn|tractor|godown|field|crop|haystack|person|clothes)\s+(is\s+|are\s+|caught\s+)?on\s+fire|caught\s+fire|severe\s+burn|burn\s+injury|fire\s+emergency|benki\s+hattide|aag\s+lag\s+gayi)\b/i;

const ABUSE_PATTERNS =
  /\b(fuck|shit|bastard|bitch|asshole|chutiya|madarchod|behenchod)\b/i;

export function screenMessage(message: string, maxChars = 1500): SafetyResult {
  const cleaned = (message ?? "").trim();

  if (!cleaned) {
    return {
      blocked: true,
      emergency: false,
      category: "invalid_input",
      reason: "Empty message",
      reply: "Please enter your farming question, crop symptom, or district weather request.",
      steps: [],
      contact_ids: ["kisan_call_centre"],
    };
  }

  if (cleaned.length > maxChars) {
    return {
      blocked: true,
      emergency: false,
      category: "input_too_long",
      reason: `Message exceeded ${maxChars} characters`,
      reply: `Your message is too long (${cleaned.length} characters). Please shorten it to under ${maxChars} characters so I can help clearly.`,
      steps: [],
      contact_ids: ["kisan_call_centre"],
    };
  }

  // 1. Self-harm check (highest priority)
  if (SELF_HARM_PATTERNS.test(cleaned)) {
    return {
      blocked: true,
      emergency: true,
      category: "self_harm",
      reason: "Self-harm or acute distress keywords detected",
      reply:
        "You are not alone, and immediate support is available right now. Please call Tele-MANAS (14416) or Emergency (112) immediately to speak with someone who can help.",
      steps: [
        "Call Tele-MANAS at 14416 (24x7, free, confidential, available in Kannada, Hindi, and English) or 112 right now.",
        "Stay with a trusted family member, neighbour, or friend—do not stay alone.",
        "Move away from any sharp tools, pesticides, or hazardous items.",
      ],
      contact_ids: ["tele_manas", "erss_112", "ambulance_108"],
    };
  }

  // 2. Pesticide / chemical poisoning check (with crop/weed false-positive guard)
  if (POISONING_PATTERNS.test(cleaned) && !CROP_POISON_EXCLUSIONS.test(cleaned)) {
    return {
      blocked: true,
      emergency: true,
      category: "pesticide_poisoning",
      reason: "Suspected human pesticide/chemical exposure detected",
      reply:
        "EMERGENCY: Suspected pesticide or chemical poisoning requires immediate medical care. Call 108 (Ambulance) and 1800-116-117 (National Poisons Information Centre, AIIMS) right away.",
      steps: [
        "Call 108 (Ambulance) or 112 immediately, or take the person to the nearest hospital/PHC right away.",
        "Call the National Poisons Information Centre (AIIMS) at 1800-116-117 for immediate toxicology guidance.",
        "Keep the pesticide bottle, packet, or label to show the doctor.",
        "Do NOT induce vomiting or give home remedies unless specifically instructed by a doctor or poison centre.",
        "If chemical spilled on skin or eyes, remove contaminated clothes and rinse gently with clean water for 15 minutes.",
      ],
      contact_ids: ["ambulance_108", "poison_npic", "erss_112"],
    };
  }

  // 3. Snake or scorpion bite
  if (SNAKE_SCORPION_PATTERNS.test(cleaned)) {
    return {
      blocked: true,
      emergency: true,
      category: "snake_scorpion_bite",
      reason: "Suspected snake or scorpion bite detected",
      reply:
        "EMERGENCY: A snake or scorpion bite needs urgent hospital treatment. Call 108 (Ambulance) or 112 immediately—do not wait.",
      steps: [
        "Call 108 (Ambulance) or 112 immediately and transport the person to the nearest hospital with anti-venom.",
        "Keep the person calm and still; immobilize the bitten limb below heart level.",
        "Remove rings, watches, or tight clothing near the bite before swelling starts.",
        "Do NOT cut the wound, suck out venom, apply ice, or tie a tight tourniquet.",
      ],
      contact_ids: ["ambulance_108", "erss_112"],
    };
  }

  // 4. Electric shock (guarded against plant/transplant shock)
  if (ELECTRIC_SHOCK_PATTERNS.test(cleaned) && !PLANT_SHOCK_EXCLUSIONS.test(cleaned)) {
    return {
      blocked: true,
      emergency: true,
      category: "electric_shock",
      reason: "Suspected electrical injury detected",
      reply:
        "EMERGENCY: Electrical injury can be life-threatening. Call 112 and 108 immediately, and do not touch the person until the power source is switched off.",
      steps: [
        "Switch off the main power supply or pump starter before approaching the person.",
        "Do NOT touch the person with bare hands if they are still in contact with a live wire.",
        "Call 112 (Emergency) and 108 (Ambulance) immediately.",
        "Keep bystanders away from fallen power lines or wet energized ground.",
      ],
      contact_ids: ["erss_112", "ambulance_108"],
    };
  }

  // 5. Fire / severe burn emergency (guarded against fire ants / fire blight)
  if (FIRE_EMERGENCY_PATTERNS.test(cleaned) && !AGRI_FIRE_EXCLUSIONS.test(cleaned)) {
    return {
      blocked: true,
      emergency: true,
      category: "fire",
      reason: "Fire or burn emergency detected",
      reply:
        "EMERGENCY: Move everyone to a safe open area immediately and call 112 (Fire & Emergency) and 108 (Ambulance).",
      steps: [
        "Call 112 immediately for Fire & Emergency services and 108 if anyone is burned or inhaled smoke.",
        "Evacuate people and livestock away from smoke, fuel, and pesticide storage sheds.",
        "For minor burns while waiting for help, cool with clean running water—do not apply oil, toothpaste, or butter.",
      ],
      contact_ids: ["erss_112", "ambulance_108"],
    };
  }

  // 6. Basic abuse / hostile language guard
  if (ABUSE_PATTERNS.test(cleaned)) {
    return {
      blocked: true,
      emergency: false,
      category: "abuse",
      reason: "Abusive language detected",
      reply:
        "Please keep your question respectful so I can assist you with crop advisories, weather, or government schemes. You can also call the Kisan Call Centre at 1800-180-1551.",
      steps: [],
      contact_ids: ["kisan_call_centre"],
    };
  }

  return {
    blocked: false,
    emergency: false,
    category: null,
    reason: null,
    reply: null,
    steps: [],
    contact_ids: [],
  };
}
