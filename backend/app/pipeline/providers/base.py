"""Provider interface and factory so Phase 2 OpenAI or other providers plug in cleanly."""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any

from app.config.settings import Settings
from app.models.schemas import (
    AnswerDraft,
    InterpretationResult,
    ModerationResult,
    RetrievedPassage,
)


class ProviderConfigurationError(RuntimeError):
    """Raised when a selected provider is misconfigured (e.g., missing API key)."""


class LLMProvider(ABC):
    """Abstract provider contract used by the pipeline orchestrator."""

    name: str

    @abstractmethod
    def moderate(self, text: str) -> ModerationResult:
        """Screen text via provider moderation (no-op pass in OfflineProvider)."""

    @abstractmethod
    def compose_answer(
        self,
        question: str,
        interpretation: InterpretationResult,
        passages: list[RetrievedPassage],
        tool_results: dict[str, Any],
    ) -> AnswerDraft:
        """Compose a sourced farmer-friendly answer from retrieved passages and tool results."""

    def call_tools(
        self,
        question: str,
        interpretation: InterpretationResult,
        tool_schemas: list[dict[str, Any]],
    ) -> list[dict[str, Any]]:
        """Optional native function-calling hook (Phase 2 OpenAI Responses API)."""
        return []
