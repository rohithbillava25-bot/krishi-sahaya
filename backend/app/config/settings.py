"""Runtime settings with safe, zero-environment-variable defaults for Phase 1."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    """Application settings loaded from environment variables with offline defaults."""

    app_name: str = "KrishiSahaya Agriculture Advisory API"
    app_version: str = "1.0.0-phase1"
    llm_provider: str = "offline"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    max_message_chars: int = 1500
    max_history_items: int = 10
    weather_timeout_seconds: float = 6.0
    weather_cache_ttl_seconds: int = 600
    retriever_top_k: int = 3
    retriever_min_score: float = 5.0
    kb_dir: Path = Path(__file__).resolve().parents[2] / "data" / "kb"
    cors_origins: tuple[str, ...] = (
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    )


def get_settings() -> Settings:
    """Build Settings fresh from the current process environment (never requires .env)."""
    provider = os.getenv("LLM_PROVIDER", "offline").strip().lower() or "offline"
    api_key = os.getenv("OPENAI_API_KEY", "").strip()
    model = os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip() or "gpt-4o-mini"
    return Settings(
        llm_provider=provider,
        openai_api_key=api_key,
        openai_model=model,
    )
