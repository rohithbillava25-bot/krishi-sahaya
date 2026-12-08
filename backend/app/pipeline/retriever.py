"""BM25 knowledge base indexer and metadata-aware retriever."""

from __future__ import annotations

import json
import re
from pathlib import Path

from rank_bm25 import BM25Okapi

from app.config.metadata import NORTH_KARNATAKA_DISTRICTS, SOUTH_MALNAD_COASTAL_DISTRICTS
from app.models.schemas import InterpretationResult, KnowledgeEntry, RetrievedPassage

_STOPWORDS: set[str] = {
    "a", "an", "and", "are", "as", "at", "be", "by", "can", "do", "does",
    "for", "from", "get", "how", "i", "if", "in", "is", "it", "me", "my",
    "of", "on", "or", "please", "should", "tell", "that", "the", "this",
    "to", "was", "what", "when", "where", "which", "who", "will", "with", "you",
}

_SINGULAR_MAP: dict[str, str] = {
    "leaves": "leaf",
    "spots": "spot",
    "crops": "crop",
    "schemes": "scheme",
    "pests": "pest",
    "diseases": "disease",
    "prices": "price",
    "tomatoes": "tomato",
    "onions": "onion",
    "borers": "borer",
    "aphids": "aphid",
    "whiteflies": "whitefly",
    "weeds": "weed",
    "spraying": "spray",
    "sprays": "spray",
    "watering": "water",
    "irrigating": "irrigate",
    "irrigation": "irrigate",
    "storing": "storage",
    "testing": "test",
    "farmers": "farmer",
    "pesticides": "pesticide",
    "benefits": "benefit",
    "claims": "claim",
    "loans": "loan",
    "seeds": "seed",
    "soils": "soil",
    "symptoms": "symptom",
}

_SYNONYM_EXPANSIONS: dict[str, list[str]] = {
    "chana": ["chickpea", "bengal", "gram"],
    "kadale": ["chickpea", "bengal", "gram"],
    "bhatta": ["paddy", "rice"],
    "rice": ["paddy"],
    "jola": ["jowar", "sorghum"],
    "sorghum": ["jowar"],
    "kadlekayi": ["groundnut"],
    "peanut": ["groundnut"],
    "eerulli": ["onion"],
    "kabbu": ["sugarcane"],
    "adike": ["arecanut"],
    "vime": ["insurance", "pmfby"],
    "insurance": ["pmfby", "fasal", "bima"],
    "loan": ["kcc", "credit", "card"],
    "kcc": ["kisan", "credit", "card"],
    "kisan": ["pm", "kisan", "samman"],
    "spindle": ["blast", "spot"],
    "whitefly": ["curl", "virus"],
    "bele": ["price", "crop"],
}


def tokenize(text: str, expand_synonyms: bool = False) -> list[str]:
    """Tokenize text into normalized lowercase agricultural terms."""
    raw_tokens = re.findall(r"[a-z0-9]+", (text or "").lower())
    tokens: list[str] = []
    for tok in raw_tokens:
        if tok in _STOPWORDS or len(tok) <= 1:
            continue
        norm = _SINGULAR_MAP.get(tok, tok)
        tokens.append(norm)
        if expand_synonyms and norm in _SYNONYM_EXPANSIONS:
            tokens.extend(_SYNONYM_EXPANSIONS[norm])
    return tokens


class KnowledgeRetriever:
    """In-memory BM25Okapi retriever over Pydantic-validated KB documents."""

    def __init__(self, entries: list[KnowledgeEntry], min_score: float = 5.0) -> None:
        self.entries = entries
        self.min_score = min_score
        self._corpus_tokens: list[list[str]] = [self._entry_tokens(e) for e in entries]
        self._bm25 = BM25Okapi(self._corpus_tokens) if self._corpus_tokens else None

    @classmethod
    def from_directory(cls, kb_dir: Path, min_score: float = 5.0) -> "KnowledgeRetriever":
        """Load and schema-validate every JSON KB file inside kb_dir."""
        entries: list[KnowledgeEntry] = []
        if not kb_dir.exists():
            return cls(entries=[], min_score=min_score)

        for path in sorted(kb_dir.glob("*.json")):
            raw = json.loads(path.read_text(encoding="utf-8"))
            if not isinstance(raw, list):
                raise ValueError(f"KB file {path} must contain a JSON array")
            for item in raw:
                entries.append(KnowledgeEntry(**item))
        return cls(entries=entries, min_score=min_score)

    @staticmethod
    def _entry_tokens(entry: KnowledgeEntry) -> list[str]:
        parts = [
            entry.title,
            entry.title,  # slight weight via repetition for title match
            entry.crop,
            entry.topic,
            entry.season,
            entry.region,
            entry.summary,
            " ".join(entry.keywords),
            " ".join(entry.steps),
        ]
        return tokenize(" ".join(parts), expand_synonyms=False)

    def search(
        self,
        interpretation: InterpretationResult,
        top_k: int = 3,
    ) -> list[RetrievedPassage]:
        """Return top-k passages above threshold, boosted by matching crop/topic/region."""
        if not self._bm25 or not self.entries:
            return []

        query_tokens = tokenize(interpretation.normalized_query, expand_synonyms=True)
        if not query_tokens:
            return []

        raw_scores = self._bm25.get_scores(query_tokens)
        loc_lower = interpretation.location.lower()
        scored: list[RetrievedPassage] = []

        for entry, raw_score in zip(self.entries, raw_scores):
            bm25_val = float(raw_score)
            if bm25_val < 4.5:
                # Gate metadata boosting on genuine lexical overlap so out-of-domain queries stay no-match
                continue

            boost = 0.0
            if interpretation.crop != "general":
                if entry.crop == interpretation.crop:
                    boost += 1.1
                elif entry.crop != "general":
                    boost -= 0.35

            if entry.topic == interpretation.topic:
                boost += 0.5

            region_lower = entry.region.lower()
            if loc_lower in NORTH_KARNATAKA_DISTRICTS and "north" in region_lower:
                boost += 0.35
            elif loc_lower in SOUTH_MALNAD_COASTAL_DISTRICTS and (
                "south" in region_lower or "malnad" in region_lower or "coastal" in region_lower
            ):
                boost += 0.35

            boosted = bm25_val + boost
            if boosted >= self.min_score:
                scored.append(
                    RetrievedPassage(
                        entry=entry,
                        bm25_score=round(bm25_val, 4),
                        boosted_score=round(boosted, 4),
                    )
                )

        scored.sort(key=lambda item: item.boosted_score, reverse=True)
        return scored[:top_k]
