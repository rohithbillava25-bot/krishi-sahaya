"""Provider factory selecting OfflineProvider or OpenAIProvider safely."""

from __future__ import annotations

from app.config.settings import Settings
from app.pipeline.providers.base import LLMProvider, ProviderConfigurationError
from app.pipeline.providers.offline import OfflineProvider
from app.pipeline.providers.openai_stub import OpenAIProvider


def create_provider(settings: Settings) -> LLMProvider:
    """Instantiate the configured LLM provider without importing external SDKs in offline mode."""
    provider_name = settings.llm_provider.lower()
    if provider_name == "offline":
        return OfflineProvider()
    if provider_name == "openai":
        return OpenAIProvider(api_key=settings.openai_api_key, model=settings.openai_model)
    raise ProviderConfigurationError(
        f"Unsupported LLM_PROVIDER='{settings.llm_provider}'. Supported values in Phase 1: 'offline' (default) or 'openai' (stub)."
    )
