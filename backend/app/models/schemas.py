"""Pydantic schemas for API requests, responses, knowledge entries, and pipeline stages."""

from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field, HttpUrl


class OptionItem(BaseModel):
    """Generic id/label option for UI selectors."""

    id: str
    label: str


class ContactItem(BaseModel):
    """Escalation helpline or emergency contact."""

    id: str
    name: str
    number: str
    tel_uri: str
    availability: str
    category: Literal["emergency", "agri"]
    description: str
    source_url: str


class KnowledgeEntry(BaseModel):
    """Schema-validated knowledge base document."""

    id: str
    crop: str
    topic: str
    season: str
    region: str
    title: str
    summary: str
    steps: list[str] = Field(min_length=1)
    keywords: list[str] = Field(default_factory=list)
    source_name: str
    source_url: HttpUrl
    updated_date: str
    needs_verification: bool = False


class ChatHistoryItem(BaseModel):
    """Single historical turn passed from client."""

    role: Literal["user", "assistant"]
    content: str = Field(max_length=2000)


class ChatRequest(BaseModel):
    """Incoming payload for POST /api/chat."""

    message: str = Field(..., description="Farmer's question or message")
    location: str = Field(default="Mandya", description="District or town name")
    crop: str = Field(default="general", description="Selected crop identifier or name")
    context_type: str = Field(
        default="crop_advisory",
        description="Selected topic / incident category",
    )
    history: list[ChatHistoryItem] = Field(default_factory=list)


class AdvisoryCard(BaseModel):
    """Structured guidance card rendered beneath an assistant reply."""

    id: str
    title: str
    steps: list[str]
    source_name: str
    source_url: str
    date: str
    crop: str
    topic: str
    needs_verification: bool = False
    verify_note: str = (
        "Verify specific recommendations and chemical doses with your local KVK / Agriculture Officer."
    )


class WeatherDay(BaseModel):
    """Single day forecast summary."""

    date: str
    temp_min_c: float
    temp_max_c: float
    precipitation_prob_max: int
    precipitation_sum_mm: float
    wind_speed_max_kmh: float


class WeatherSummary(BaseModel):
    """Weather tool payload for frontend weather card."""

    location_resolved: str
    latitude: float
    longitude: float
    days: list[WeatherDay]
    farm_advice: str
    source_name: str = "Open-Meteo Forecast API"
    source_url: str = "https://open-meteo.com/"
    fetched_at: str
    cached: bool = False


class DemoMarketItem(BaseModel):
    """Clearly flagged demo mandi price row."""

    commodity: str
    market: str
    modal_price_inr_per_quintal: int
    min_price_inr_per_quintal: int
    max_price_inr_per_quintal: int
    unit: str = "INR / Quintal (DEMO DATA)"
    is_demo: bool = True
    disclaimer: str


class ChatResponse(BaseModel):
    """Full response returned by POST /api/chat."""

    reply: str
    cards: list[AdvisoryCard] = Field(default_factory=list)
    contacts: list[ContactItem] = Field(default_factory=list)
    weather: WeatherSummary | None = None
    demo_market: list[DemoMarketItem] = Field(default_factory=list)
    emergency: bool = False
    emergency_category: str | None = None
    no_match: bool = False
    tools_used: list[str] = Field(default_factory=list)
    provider: str
    disclaimer: str = (
        "Guidance is informational only. Confirm chemical doses, local varieties, and scheme deadlines with your KVK or Agriculture Officer."
    )
    pipeline_trace: dict[str, Any] = Field(default_factory=dict)


class HealthResponse(BaseModel):
    """Health check response."""

    status: Literal["ok"]
    provider: str
    kb_entries_loaded: int
    timestamp: str


class MetaResponse(BaseModel):
    """Districts, crops, context types, and helplines metadata."""

    districts: list[dict[str, Any]]
    crops: list[OptionItem]
    context_types: list[OptionItem]
    contacts: list[ContactItem]
    season: str = "Rabi / Winter (December)"


class SafetyResult(BaseModel):
    """Outcome of pre-model safety screening."""

    blocked: bool = False
    emergency: bool = False
    category: str | None = None
    reason: str | None = None
    reply: str | None = None
    steps: list[str] = Field(default_factory=list)
    contact_ids: list[str] = Field(default_factory=list)


class ModerationResult(BaseModel):
    """Outcome of provider-level moderation hook."""

    flagged: bool = False
    category: str | None = None
    reason: str | None = None


class InterpretationResult(BaseModel):
    """Extracted query intent, crop, location, and required tools."""

    topic: str
    crop: str
    location: str
    needs_weather: bool = False
    needs_market_demo: bool = False
    needs_schemes: bool = False
    intent: str = "advisory"
    normalized_query: str


class RetrievedPassage(BaseModel):
    """Scored KB document returned by the retriever."""

    entry: KnowledgeEntry
    bm25_score: float
    boosted_score: float


class AnswerDraft(BaseModel):
    """Composed answer returned by an LLMProvider."""

    reply: str
    no_match: bool = False
    used_passage_ids: list[str] = Field(default_factory=list)
