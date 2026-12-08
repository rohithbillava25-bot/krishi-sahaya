"""Deterministic rule-and-template OfflineProvider (default in Phase 1, zero API keys)."""

from __future__ import annotations

from typing import Any

from app.models.schemas import (
    AnswerDraft,
    DemoMarketItem,
    InterpretationResult,
    ModerationResult,
    RetrievedPassage,
    WeatherSummary,
)
from app.pipeline.providers.base import LLMProvider


class OfflineProvider(LLMProvider):
    """Fully functional offline provider combining retrieval templates and tool outputs."""

    name = "offline"

    def moderate(self, text: str) -> ModerationResult:
        # Pre-model regex safety screen handles deterministic checks offline.
        return ModerationResult(flagged=False)

    def compose_answer(
        self,
        question: str,
        interpretation: InterpretationResult,
        passages: list[RetrievedPassage],
        tool_results: dict[str, Any],
    ) -> AnswerDraft:
        weather: WeatherSummary | None = tool_results.get("weather")
        weather_error: str | None = tool_results.get("weather_error")
        demo_market: list[DemoMarketItem] = tool_results.get("demo_market") or []

        crop_label = (
            interpretation.crop.capitalize()
            if interpretation.crop != "general"
            else "your crop"
        )
        loc_label = interpretation.location

        parts: list[str] = []

        # 1. Demo market price request handling
        if demo_market:
            top = demo_market[0]
            parts.append(
                f"Here is sample (DEMO) market rate data for {top.commodity} near {loc_label}: "
                f"modal rate ₹{top.modal_price_inr_per_quintal}/quintal (range ₹{top.min_price_inr_per_quintal}–₹{top.max_price_inr_per_quintal}). "
                "Live mandi feeds are not connected in Phase 1—please verify today's actual APMC rate on agmarknet.gov.in or with your local mandi before selling."
            )

        # 2. Weather tool summary
        if weather is not None:
            parts.append(
                f"For {weather.location_resolved} ({crop_label}): {weather.farm_advice}"
            )
        elif weather_error:
            parts.append(
                f"I could not fetch the live weather forecast for {loc_label} right now ({weather_error}). "
                "Please check IMD Meghdoot or KSNDMC before spraying."
            )

        # 3. Knowledge base guidance
        if passages:
            lead = passages[0].entry
            if not weather and not demo_market:
                parts.append(
                    f"For {crop_label} in {loc_label}, here is verified guidance on **{lead.title}** "
                    f"(Source: {lead.source_name}, updated {lead.updated_date}):"
                )
            else:
                parts.append(
                    f"Related guidance from **{lead.title}** ({lead.source_name}) is shown in the advisory card below."
                )

            if lead.needs_verification:
                parts.append(
                    "Note: Local district details for this topic vary—confirm with your nearest KVK or Raitha Samparka Kendra (RSK)."
                )

            return AnswerDraft(
                reply=" ".join(parts),
                no_match=False,
                used_passage_ids=[p.entry.id for p in passages],
            )

        # If weather or demo_market answered the question cleanly without needing a KB doc match
        if weather is not None or demo_market:
            return AnswerDraft(
                reply=" ".join(parts),
                no_match=False,
                used_passage_ids=[],
            )

        # 4. Honest no-match fallback
        fallback_msg = (
            f"I could not find verified official guidance in my local knowledge base for that question "
            f"(context: {crop_label} in {loc_label}). Rather than guessing, please call the **Kisan Call Centre (1800-180-1551)** "
            "or contact your nearest Krishi Vigyan Kendra (KVK) / Raitha Samparka Kendra (RSK)."
        )
        if weather_error:
            fallback_msg = " ".join(parts) + " " + fallback_msg

        return AnswerDraft(
            reply=fallback_msg,
            no_match=True,
            used_passage_ids=[],
        )
