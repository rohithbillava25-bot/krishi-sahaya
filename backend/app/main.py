"""FastAPI application entry point for KrishiSahaya Phase 1."""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from app.config.contacts import get_all_contacts
from app.config.metadata import CONTEXT_TYPES, CROPS, KARNATAKA_DISTRICTS
from app.config.settings import Settings, get_settings
from app.models.schemas import (
    ChatRequest,
    ChatResponse,
    HealthResponse,
    MetaResponse,
    WeatherSummary,
)
from app.pipeline.orchestrator import AdvisoryOrchestrator
from app.pipeline.providers.base import ProviderConfigurationError
from app.pipeline.providers.factory import create_provider
from app.pipeline.retriever import KnowledgeRetriever
from app.tools.weather import (
    WeatherLocationNotFoundError,
    WeatherServiceError,
    WeatherTool,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)


def create_app(
    settings: Settings | None = None,
    weather_tool: WeatherTool | None = None,
) -> FastAPI:
    """Create and wire FastAPI app with indexed knowledge base and configured provider."""
    cfg = settings or get_settings()
    retriever = KnowledgeRetriever.from_directory(
        kb_dir=cfg.kb_dir,
        min_score=cfg.retriever_min_score,
    )
    w_tool = weather_tool or WeatherTool(
        timeout_seconds=cfg.weather_timeout_seconds,
        cache_ttl_seconds=cfg.weather_cache_ttl_seconds,
    )

    app = FastAPI(
        title=cfg.app_name,
        version=cfg.app_version,
        description=(
            "Phase 1 Conversational Agriculture Advisory API for Karnataka & India. "
            "Runs 100% locally with BM25 retrieval, deterministic safety screening, and Open-Meteo weather."
        ),
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(cfg.cors_origins),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.state.settings = cfg
    app.state.retriever = retriever
    app.state.weather_tool = w_tool

    @app.get("/api/health", response_model=HealthResponse, tags=["system"])
    def health() -> HealthResponse:
        return HealthResponse(
            status="ok",
            provider=cfg.llm_provider,
            kb_entries_loaded=len(retriever.entries),
            timestamp=datetime.now(timezone.utc).isoformat(),
        )

    @app.get("/api/meta", response_model=MetaResponse, tags=["metadata"])
    def meta() -> MetaResponse:
        return MetaResponse(
            districts=KARNATAKA_DISTRICTS,
            crops=CROPS,
            context_types=CONTEXT_TYPES,
            contacts=get_all_contacts(),
        )

    @app.get("/api/weather", response_model=WeatherSummary, tags=["tools"])
    def weather(
        location: str = Query(..., min_length=1, description="District or town name"),
        days: int = Query(default=3, ge=1, le=7),
    ) -> WeatherSummary:
        try:
            return w_tool.get_weather_forecast(location=location, days=days)
        except WeatherLocationNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except WeatherServiceError as exc:
            msg = str(exc)
            status_code = 504 if "timed out" in msg.lower() else 502
            raise HTTPException(status_code=status_code, detail=msg) from exc

    @app.post("/api/chat", response_model=ChatResponse, tags=["advisory"])
    def chat(request: ChatRequest) -> ChatResponse:
        try:
            provider = create_provider(cfg)
        except ProviderConfigurationError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc

        orchestrator = AdvisoryOrchestrator(
            settings=cfg,
            retriever=retriever,
            provider=provider,
            weather_tool=w_tool,
        )
        return orchestrator.handle_chat(request)

    return app


app = create_app()
