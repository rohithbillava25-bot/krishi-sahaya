"""Phase 2 OpenAIProvider stub (makes ZERO network/OpenAI imports or calls in Phase 1)."""

from __future__ import annotations

from typing import Any

from app.models.schemas import (
    AnswerDraft,
    InterpretationResult,
    ModerationResult,
    RetrievedPassage,
)
from app.pipeline.providers.base import LLMProvider, ProviderConfigurationError


class OpenAIProvider(LLMProvider):
    """Stub provider documenting exact Phase 2 OpenAI Responses API integration points.

    Phase 1 contract:
    - Never imports `openai` at module load or makes network requests.
    - Selecting `LLM_PROVIDER=openai` without `OPENAI_API_KEY` fails cleanly with
      `ProviderConfigurationError`, never an unhandled crash.
    """

    name = "openai"

    def __init__(self, api_key: str, model: str = "gpt-4o-mini") -> None:
        if not api_key:
            raise ProviderConfigurationError(
                "OpenAI provider selected (LLM_PROVIDER=openai), but OPENAI_API_KEY is not set. "
                "Leave LLM_PROVIDER=offline for Phase 1 keyless mode, or add OPENAI_API_KEY in Phase 2."
            )
        self.api_key = api_key
        self.model = model
        raise ProviderConfigurationError(
            "OpenAIProvider is a Phase 2 stub and is not enabled in Phase 1. "
            "Use LLM_PROVIDER=offline (see docs/phase2-openai-integration.md)."
        )

    def moderate(self, text: str) -> ModerationResult:
        # TODO (Phase 2): Call client.moderations.create(model="omni-moderation-latest", input=text)
        raise NotImplementedError("Phase 2: OpenAI moderation not active in Phase 1")

    def call_tools(
        self,
        question: str,
        interpretation: InterpretationResult,
        tool_schemas: list[dict[str, Any]],
    ) -> list[dict[str, Any]]:
        # TODO (Phase 2): Pass tool_schemas + file_search vector store to client.responses.create(...)
        raise NotImplementedError("Phase 2: OpenAI tool calling not active in Phase 1")

    def compose_answer(
        self,
        question: str,
        interpretation: InterpretationResult,
        passages: list[RetrievedPassage],
        tool_results: dict[str, Any],
    ) -> AnswerDraft:
        # TODO (Phase 2): Use OpenAI Responses API with structured JSON output + cited File Search chunks
        raise NotImplementedError("Phase 2: OpenAI Responses composition not active in Phase 1")
