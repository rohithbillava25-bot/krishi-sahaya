"""Unit tests for LLMProvider abstraction and Phase 1 OpenAIProvider stub fallback."""

import pytest

from app.config.settings import Settings, get_settings
from app.pipeline.providers.base import ProviderConfigurationError
from app.pipeline.providers.factory import create_provider
from app.pipeline.providers.offline import OfflineProvider


def test_default_settings_require_no_env(monkeypatch):
    monkeypatch.delenv("LLM_PROVIDER", raising=False)
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    cfg = get_settings()
    assert cfg.llm_provider == "offline"
    provider = create_provider(cfg)
    assert isinstance(provider, OfflineProvider)


def test_openai_provider_without_key_fails_cleanly():
    cfg = Settings(llm_provider="openai", openai_api_key="")
    with pytest.raises(ProviderConfigurationError) as exc_info:
        create_provider(cfg)
    assert "OPENAI_API_KEY is not set" in str(exc_info.value)


def test_unknown_provider_fails_cleanly():
    cfg = Settings(llm_provider="unknown_xyz")
    with pytest.raises(ProviderConfigurationError):
        create_provider(cfg)
