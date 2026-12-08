"""Main 6-stage pipeline orchestrator with structured JSON logging."""

from __future__ import annotations

import json
import logging
from typing import Any

from app.config.contacts import get_contacts_by_ids
from app.config.settings import Settings
from app.models.schemas import (
    AdvisoryCard,
    ChatRequest,
    ChatResponse,
    DemoMarketItem,
    WeatherSummary,
)
from app.pipeline.interpreter import interpret_query
from app.pipeline.providers.base import LLMProvider
from app.pipeline.retriever import KnowledgeRetriever
from app.pipeline.safety import screen_message
from app.tools.contacts import get_helpline_contacts
from app.tools.demo_market import get_mandi_prices_demo
from app.tools.weather import WeatherError, WeatherTool

logger = logging.getLogger("krishi_sahaya.pipeline")


class AdvisoryOrchestrator:
    """Executes safety -> interpretation -> retrieval -> tools -> answer composition."""

    def __init__(
        self,
        settings: Settings,
        retriever: KnowledgeRetriever,
        provider: LLMProvider,
        weather_tool: WeatherTool,
    ) -> None:
        self.settings = settings
        self.retriever = retriever
        self.provider = provider
        self.weather_tool = weather_tool

    def handle_chat(self, request: ChatRequest) -> ChatResponse:
        # Stage 1: Deterministic Safety Screen (never bypasses for emergency)
        safety = screen_message(request.message, max_chars=self.settings.max_message_chars)
        if safety.blocked:
            contacts = get_contacts_by_ids(safety.contact_ids)
            trace = {
                "safety": {
                    "blocked": True,
                    "emergency": safety.emergency,
                    "category": safety.category,
                    "reason": safety.reason,
                },
                "model_bypassed": True,
                "retrieval_skipped": True,
                "provider": "safety_rules_only" if safety.emergency else self.provider.name,
            }
            logger.info("pipeline_stage=%s", json.dumps(trace))

            cards: list[AdvisoryCard] = []
            if safety.emergency and safety.steps:
                cards.append(
                    AdvisoryCard(
                        id=f"emergency_{safety.category}",
                        title="Immediate Emergency Steps",
                        steps=safety.steps,
                        source_name="Government of India Emergency Services",
                        source_url="https://112.gov.in/",
                        date="2026-12-06",
                        crop="general",
                        topic="emergency",
                        needs_verification=False,
                        verify_note="Seek in-person medical or emergency help immediately.",
                    )
                )

            return ChatResponse(
                reply=safety.reply or "Please contact emergency services immediately.",
                cards=cards,
                contacts=contacts,
                emergency=safety.emergency,
                emergency_category=safety.category,
                tools_used=["safety_screen"],
                provider="safety_rules_only" if safety.emergency else self.provider.name,
                pipeline_trace=trace,
            )

        # Stage 2: Provider Moderation Hook
        moderation = self.provider.moderate(request.message)
        if moderation.flagged:
            contacts = get_contacts_by_ids(["kisan_call_centre"])
            trace = {
                "safety": {"blocked": False, "emergency": False},
                "moderation": {"flagged": True, "category": moderation.category},
            }
            logger.info("pipeline_stage=%s", json.dumps(trace))
            return ChatResponse(
                reply="I cannot assist with that request. Please ask a farming, weather, or scheme question.",
                contacts=contacts,
                tools_used=["moderation"],
                provider=self.provider.name,
                pipeline_trace=trace,
            )

        # Stage 3: Query Interpretation
        interp = interpret_query(
            message=request.message,
            location=request.location,
            crop=request.crop,
            context_type=request.context_type,
        )

        # Stage 4: Knowledge Base Retrieval
        passages = self.retriever.search(interp, top_k=self.settings.retriever_top_k)

        # Stage 5: Live & Demo Tools
        tools_used: list[str] = []
        tool_results: dict[str, Any] = {}
        weather_summary: WeatherSummary | None = None
        demo_market: list[DemoMarketItem] = []

        if interp.needs_weather:
            tools_used.append("get_weather_forecast")
            try:
                weather_summary = self.weather_tool.get_weather_forecast(interp.location, days=3)
                tool_results["weather"] = weather_summary
            except WeatherError as exc:
                tool_results["weather_error"] = str(exc)

        if interp.needs_market_demo:
            tools_used.append("get_service_or_mandi_demo")
            demo_market = get_mandi_prices_demo(interp.crop, interp.location)
            tool_results["demo_market"] = demo_market

        tools_used.append("get_helpline_contacts")
        contacts = get_helpline_contacts(interp.topic)

        # Stage 6: Answer Composition
        draft = self.provider.compose_answer(
            question=request.message,
            interpretation=interp,
            passages=passages,
            tool_results=tool_results,
        )

        cards = [
            AdvisoryCard(
                id=p.entry.id,
                title=p.entry.title,
                steps=p.entry.steps,
                source_name=p.entry.source_name,
                source_url=str(p.entry.source_url),
                date=p.entry.updated_date,
                crop=p.entry.crop,
                topic=p.entry.topic,
                needs_verification=p.entry.needs_verification,
            )
            for p in passages
        ]

        trace = {
            "safety": {"blocked": False, "emergency": False},
            "interpretation": {
                "crop": interp.crop,
                "location": interp.location,
                "topic": interp.topic,
                "intent": interp.intent,
                "needs_weather": interp.needs_weather,
                "needs_market_demo": interp.needs_market_demo,
            },
            "retrieval": [
                {
                    "id": p.entry.id,
                    "bm25_score": p.bm25_score,
                    "boosted_score": p.boosted_score,
                }
                for p in passages
            ],
            "tools_used": tools_used,
            "provider": self.provider.name,
            "no_match": draft.no_match,
        }
        logger.info("pipeline_stage=%s", json.dumps(trace))

        return ChatResponse(
            reply=draft.reply,
            cards=cards,
            contacts=contacts,
            weather=weather_summary,
            demo_market=demo_market,
            emergency=False,
            no_match=draft.no_match,
            tools_used=tools_used,
            provider=self.provider.name,
            pipeline_trace=trace,
        )
