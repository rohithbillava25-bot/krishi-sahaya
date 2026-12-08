"""Deterministic query interpretation: crop, location, topic, and tool intent extraction."""

from __future__ import annotations

import re

from app.config.metadata import KARNATAKA_DISTRICTS
from app.models.schemas import InterpretationResult

CROP_ALIASES: dict[str, tuple[str, ...]] = {
    "ragi": ("ragi", "finger millet", "fingermillet", "eleusine"),
    "paddy": ("paddy", "rice", "bhatta", "dhan"),
    "maize": ("maize", "corn", "makka", "musukina jola"),
    "jowar": ("jowar", "sorghum", "jola", "cholam"),
    "wheat": ("wheat", "godhi", "gehu"),
    "chickpea": ("chickpea", "bengal gram", "chana", "kadale", "gram"),
    "groundnut": ("groundnut", "peanut", "kadlekayi", "moongphali"),
    "sunflower": ("sunflower", "suryakanthi", "surajmukhi"),
    "tomato": ("tomato", "tamatar"),
    "onion": ("onion", "eerulli", "pyaz"),
    "sugarcane": ("sugarcane", "sugar cane", "kabbu", "ganna"),
    "arecanut": ("arecanut", "areca", "betel nut", "adike", "supari"),
    "coffee": ("coffee", "arabica", "robusta", "kaapi"),
}

DISTRICT_ALIASES: dict[str, str] = {
    "bangalore": "Bengaluru Urban",
    "bengaluru": "Bengaluru Urban",
    "bangalore rural": "Bengaluru Rural",
    "mysore": "Mysuru",
    "gulbarga": "Kalaburagi",
    "bijapur": "Vijayapura",
    "belgaum": "Belagavi",
    "shimoga": "Shivamogga",
    "tumkur": "Tumakuru",
    "bellary": "Ballari",
    "chikmagalur": "Chikkamagaluru",
    "mangalore": "Dakshina Kannada",
    "mangaluru": "Dakshina Kannada",
    "hubli": "Dharwad",
    "hubballi": "Dharwad",
    "hospet": "Vijayanagara",
    "hosapete": "Vijayanagara",
    "karwar": "Uttara Kannada",
    "coorg": "Kodagu",
    "madikeri": "Kodagu",
}

_WEATHER_KEYWORDS = re.compile(
    r"\b(weather|rain|rainy|rainfall|forecast|spray|spraying|wind|temperature|"
    r"humidity|irrigate|irrigation|harvest\s+tomorrow|male|hawa|barish)\b",
    re.IGNORECASE,
)

_MARKET_KEYWORDS = re.compile(
    r"\b(price|prices|rate|rates|mandi|apmc|market|bajar|bele|quintal|cost\s+of|service\s+status)\b",
    re.IGNORECASE,
)

_SCHEME_KEYWORDS = re.compile(
    r"\b(scheme|schemes|insurance|pmfby|pm-kisan|pmkisan|kcc|kisan\s+credit|loan|"
    r"subsidy|yojana|yojane|vime|bele\s+vime|compensation|soil\s+health\s+card)\b",
    re.IGNORECASE,
)

_PEST_KEYWORDS = re.compile(
    r"\b(pest|pests|disease|spot|spots|spindle|blast|blight|wilt|borer|armyworm|"
    r"aphid|whitefly|curl|rust|tikka|fungus|insect|yellowing|rot|koleroga|rooga|keeda)\b",
    re.IGNORECASE,
)


def _detect_crop(text_lower: str, fallback_crop: str) -> str:
    for crop_id, aliases in CROP_ALIASES.items():
        for alias in aliases:
            if re.search(rf"\b{re.escape(alias)}\b", text_lower):
                return crop_id
    return fallback_crop or "general"


def _detect_location(text: str, fallback_location: str) -> str:
    text_lower = text.lower()
    for d in KARNATAKA_DISTRICTS:
        name = str(d["name"])
        if re.search(rf"\b{re.escape(name.lower())}\b", text_lower):
            return name
    for alias, canonical in DISTRICT_ALIASES.items():
        if re.search(rf"\b{re.escape(alias)}\b", text_lower):
            return canonical

    # Extract explicit "in <Location>" if a user types a custom town outside the 31 districts
    match = re.search(r"\bin\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)", text)
    if match:
        candidate = match.group(1).strip()
        if candidate.lower() not in {"december", "rabi", "kharif", "winter", "karnataka", "india"}:
            return candidate

    return (fallback_location or "Mandya").strip() or "Mandya"


def interpret_query(
    message: str,
    location: str = "Mandya",
    crop: str = "general",
    context_type: str = "crop_advisory",
) -> InterpretationResult:
    """Identify crop, location, topic, and live tool triggers from message + UI context."""
    cleaned = (message or "").strip()
    lower = cleaned.lower()

    detected_crop = _detect_crop(lower, crop)
    detected_location = _detect_location(cleaned, location)

    needs_weather = bool(_WEATHER_KEYWORDS.search(lower)) or context_type == "weather"
    needs_market_demo = bool(_MARKET_KEYWORDS.search(lower)) or context_type == "service_status"
    needs_schemes = bool(_SCHEME_KEYWORDS.search(lower)) or context_type == "schemes"
    is_pest = bool(_PEST_KEYWORDS.search(lower)) or context_type == "pest_disease"

    if needs_market_demo:
        topic = "service_status"
        intent = "market_price_demo"
    elif needs_schemes and not is_pest:
        topic = "schemes"
        intent = "scheme_guidance"
    elif is_pest:
        topic = "pest_disease"
        intent = "pest_management"
    elif needs_weather:
        topic = "weather"
        intent = "weather_spray_decision"
    else:
        topic = context_type or "crop_advisory"
        intent = "general_advisory"

    return InterpretationResult(
        topic=topic,
        crop=detected_crop,
        location=detected_location,
        needs_weather=needs_weather,
        needs_market_demo=needs_market_demo,
        needs_schemes=needs_schemes,
        intent=intent,
        normalized_query=cleaned,
    )
