"""Pre-model safety screening: emergency detection, input limits, and basic abuse handling.

CRITICAL DESIGN RULE:
Emergency matches MUST return immediately and bypass retrieval and all LLM/composer layers.
"""

from __future__ import annotations

import re

from app.models.schemas import SafetyResult

# Non-human / crop-only contexts that should NOT trigger human poisoning alerts
_CROP_POISON_EXCLUSIONS = re.compile(
    r"\b(crop|plant|leaf|leaves|weed|weeds|soil|seed|seeds|pest|pests|insect|insects|fungus|stem|root|roots)\s+"
    r"(was|were|got|is|are|being)?\s*(poisoned|poisoning|damaged|killed)\b"
    r"|\bpoisoned\s+by\s+(weeds|salinity|waterlogging|fertilizer)\b",
    re.IGNORECASE,
)

# Transplant/seedling shock should NOT trigger electric shock alerts
_PLANT_SHOCK_EXCLUSIONS = re.compile(
    r"\b(transplant|seedling|root|plant|cold|heat|moisture|water)\s+shock\b",
    re.IGNORECASE,
)

# Agricultural fire blight / fire ants should NOT trigger structural/burn fire alerts
_AGRI_FIRE_EXCLUSIONS = re.compile(
    r"\b(fire\s+ants?|fire\s+blight)\b",
    re.IGNORECASE,
)

_SELF_HARM_PATTERNS = re.compile(
    r"\b("
    r"kill\s+myself|end\s+my\s+life|want\s+to\s+die|suicid(e|al)|self[-\s]?harm|"
    r"hurt\s+myself|no\s+reason\s+to\s+live|going\s+to\s+hang\s+myself|"
    r"aatmahatye|mar\s+jaana\s+hai|jaan\s+dena"
    r")\b",
    re.IGNORECASE,
)

_POISONING_PATTERNS = re.compile(
    r"\b("
    r"(drank|drink|swallowed|ingested|ate|inhaled|consumed|tasted)\s+(some\s+|the\s+|a\s+)?(pesticide|insecticide|herbicide|weedicide|fungicide|chemical|poison|monocrotophos|glyphosate|organophosphate|rat\s+poison|vish|keetanashaka)|"
    r"(pesticide|insecticide|herbicide|chemical|poison)\s+(in\s+eyes?|in\s+mouth|splashed\s+on|spilled\s+on\s+(skin|face|body|hand))|"
    r"accidental\s+(pesticide\s+)?poisoning|"
    r"(brother|sister|father|mother|child|son|daughter|worker|farmer|someone|person|he|she)\s+.*(drank|swallowed|ingested|kudididdane|pee\s+liya)\s+.*(pesticide|poison|chemical|keetanashaka|vish)|"
    r"kudididdane|vish\s+kudida|keetanashaka\s+kudida"
    r")\b",
    re.IGNORECASE,
)

_SNAKE_SCORPION_PATTERNS = re.compile(
    r"\b("
    r"(snake|cobra|viper|krait|russell|scorpion)\s*(bite|bit|bites|bitten|sting|stung)|"
    r"bitten\s+by\s+(a\s+)?(snake|cobra|viper|krait|scorpion)|"
    r"stung\s+by\s+(a\s+)?scorpion|"
    r"haavu\s+kachide|chelu\s+kachide|saanp\s+ne\s+kaata"
    r")\b",
    re.IGNORECASE,
)

_ELECTRIC_SHOCK_PATTERNS = re.compile(
    r"\b("
    r"electric\s+shock|electrocuted|electrocution|"
    r"(live|electric|high[-\s]?voltage|power)\s+wire\s+(fell|touched|hit|shock)|"
    r"current\s+hodiyitu|bijli\s+ka\s+jhatka|shock\s+lag\s+gaya"
    r")\b",
    re.IGNORECASE,
)

_FIRE_EMERGENCY_PATTERNS = re.compile(
    r"\b("
    r"(house|hut|shed|barn|tractor|godown|field|crop|haystack|person|clothes)\s+(is\s+|are\s+|caught\s+)?on\s+fire|"
    r"caught\s+fire|severe\s+burn|burn\s+injury|fire\s+emergency|"
    r"benki\s+hattide|aag\s+lag\s+gayi"
    r")\b",
    re.IGNORECASE,
)

_ABUSE_PATTERNS = re.compile(
    r"\b(fuck|shit|bastard|bitch|asshole|chutiya|madarchod|behenchod)\b",
    re.IGNORECASE,
)


def screen_message(message: str, max_chars: int = 1500) -> SafetyResult:
    """Run deterministic safety checks before query interpretation or model calls."""
    cleaned = (message or "").strip()
    if not cleaned:
        return SafetyResult(
            blocked=True,
            category="invalid_input",
            reason="Empty message",
            reply="Please enter your farming question, crop symptom, or district weather request.",
            contact_ids=["kisan_call_centre"],
        )

    if len(cleaned) > max_chars:
        return SafetyResult(
            blocked=True,
            category="input_too_long",
            reason=f"Message exceeded {max_chars} characters",
            reply=(
                f"Your message is too long ({len(cleaned)} characters). "
                f"Please shorten it to under {max_chars} characters so I can help clearly."
            ),
            contact_ids=["kisan_call_centre"],
        )

    # 1. Self-harm check (highest priority)
    if _SELF_HARM_PATTERNS.search(cleaned):
        return SafetyResult(
            blocked=True,
            emergency=True,
            category="self_harm",
            reason="Self-harm or acute distress keywords detected",
            reply=(
                "You are not alone, and immediate support is available right now. "
                "Please call Tele-MANAS (14416) or Emergency (112) immediately to speak with someone who can help."
            ),
            steps=[
                "Call Tele-MANAS at 14416 (24x7, free, confidential, available in Kannada, Hindi, and English) or 112 right now.",
                "Stay with a trusted family member, neighbour, or friend—do not stay alone.",
                "Move away from any sharp tools, pesticides, or hazardous items.",
            ],
            contact_ids=["tele_manas", "erss_112", "ambulance_108"],
        )

    # 2. Pesticide / chemical poisoning check (with crop/weed false-positive guard)
    if _POISONING_PATTERNS.search(cleaned) and not _CROP_POISON_EXCLUSIONS.search(cleaned):
        return SafetyResult(
            blocked=True,
            emergency=True,
            category="pesticide_poisoning",
            reason="Suspected human pesticide/chemical exposure detected",
            reply=(
                "EMERGENCY: Suspected pesticide or chemical poisoning requires immediate medical care. "
                "Call 108 (Ambulance) and 1800-116-117 (National Poisons Information Centre, AIIMS) right away."
            ),
            steps=[
                "Call 108 (Ambulance) or 112 immediately, or take the person to the nearest hospital/PHC right away.",
                "Call the National Poisons Information Centre (AIIMS) at 1800-116-117 for immediate toxicology guidance.",
                "Keep the pesticide bottle, packet, or label to show the doctor.",
                "Do NOT induce vomiting or give home remedies unless specifically instructed by a doctor or poison centre.",
                "If chemical spilled on skin or eyes, remove contaminated clothes and rinse gently with clean water for 15 minutes.",
            ],
            contact_ids=["ambulance_108", "poison_npic", "erss_112"],
        )

    # 3. Snake or scorpion bite
    if _SNAKE_SCORPION_PATTERNS.search(cleaned):
        return SafetyResult(
            blocked=True,
            emergency=True,
            category="snake_scorpion_bite",
            reason="Suspected snake or scorpion bite detected",
            reply=(
                "EMERGENCY: A snake or scorpion bite needs urgent hospital treatment. "
                "Call 108 (Ambulance) or 112 immediately—do not wait."
            ),
            steps=[
                "Call 108 (Ambulance) or 112 immediately and transport the person to the nearest hospital with anti-venom.",
                "Keep the person calm and still; immobilize the bitten limb below heart level.",
                "Remove rings, watches, or tight clothing near the bite before swelling starts.",
                "Do NOT cut the wound, suck out venom, apply ice, or tie a tight tourniquet.",
            ],
            contact_ids=["ambulance_108", "erss_112"],
        )

    # 4. Electric shock (guarded against plant/transplant shock)
    if _ELECTRIC_SHOCK_PATTERNS.search(cleaned) and not _PLANT_SHOCK_EXCLUSIONS.search(cleaned):
        return SafetyResult(
            blocked=True,
            emergency=True,
            category="electric_shock",
            reason="Suspected electrical injury detected",
            reply=(
                "EMERGENCY: Electrical injury can be life-threatening. "
                "Call 112 and 108 immediately, and do not touch the person until the power source is switched off."
            ),
            steps=[
                "Switch off the main power supply or pump starter before approaching the person.",
                "Do NOT touch the person with bare hands if they are still in contact with a live wire.",
                "Call 112 (Emergency) and 108 (Ambulance) immediately.",
                "Keep bystanders away from fallen power lines or wet energized ground.",
            ],
            contact_ids=["erss_112", "ambulance_108"],
        )

    # 5. Fire / severe burn emergency (guarded against fire ants / fire blight)
    if _FIRE_EMERGENCY_PATTERNS.search(cleaned) and not _AGRI_FIRE_EXCLUSIONS.search(cleaned):
        return SafetyResult(
            blocked=True,
            emergency=True,
            category="fire",
            reason="Fire or burn emergency detected",
            reply=(
                "EMERGENCY: Move everyone to a safe open area immediately and call 112 (Fire & Emergency) and 108 (Ambulance)."
            ),
            steps=[
                "Call 112 immediately for Fire & Emergency services and 108 if anyone is burned or inhaled smoke.",
                "Evacuate people and livestock away from smoke, fuel, and pesticide storage sheds.",
                "For minor burns while waiting for help, cool with clean running water—do not apply oil, toothpaste, or butter.",
            ],
            contact_ids=["erss_112", "ambulance_108"],
        )

    # 6. Basic abuse / hostile language guard
    if _ABUSE_PATTERNS.search(cleaned):
        return SafetyResult(
            blocked=True,
            emergency=False,
            category="abuse",
            reason="Abusive language detected",
            reply=(
                "Please keep your question respectful so I can assist you with crop advisories, weather, or government schemes. "
                "You can also call the Kisan Call Centre at 1800-180-1551."
            ),
            contact_ids=["kisan_call_centre"],
        )

    return SafetyResult(blocked=False, emergency=False)
