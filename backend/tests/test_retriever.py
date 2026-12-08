"""Unit tests for BM25 retriever ranking, metadata boosting, and no-match threshold."""

from pathlib import Path

from app.pipeline.interpreter import interpret_query
from app.pipeline.retriever import KnowledgeRetriever

KB_DIR = Path(__file__).resolve().parents[1] / "data" / "kb"


def test_ragi_blast_ranks_first():
    retriever = KnowledgeRetriever.from_directory(KB_DIR)
    interp = interpret_query(
        "My ragi leaves have spindle-shaped spots, what should I do?",
        location="Mandya",
        crop="ragi",
        context_type="pest_disease",
    )
    results = retriever.search(interp, top_k=3)
    assert len(results) >= 1
    assert results[0].entry.id == "kb_ragi_blast"


def test_context_crop_boosts_without_explicit_crop_word():
    retriever = KnowledgeRetriever.from_directory(KB_DIR)
    interp = interpret_query(
        "My leaves have spindle-shaped spots",
        location="Mandya",
        crop="ragi",
        context_type="pest_disease",
    )
    results = retriever.search(interp, top_k=3)
    assert len(results) >= 1
    assert results[0].entry.id == "kb_ragi_blast"


def test_pmfby_scheme_retrieval():
    retriever = KnowledgeRetriever.from_directory(KB_DIR)
    interp = interpret_query(
        "How do I apply for PMFBY crop insurance?",
        location="Dharwad",
        crop="general",
        context_type="schemes",
    )
    results = retriever.search(interp, top_k=3)
    assert len(results) >= 1
    assert results[0].entry.id == "kb_scheme_pmfby"


def test_out_of_domain_returns_no_match_even_with_crop_selected():
    retriever = KnowledgeRetriever.from_directory(KB_DIR)
    interp = interpret_query(
        "Who won the 2024 Formula 1 Grand Prix championship?",
        location="Mandya",
        crop="ragi",
        context_type="crop_advisory",
    )
    results = retriever.search(interp, top_k=3)
    assert results == []

    interp2 = interpret_query(
        "How do I renew my international passport at the regional office?",
        location="Bengaluru Urban",
        crop="general",
        context_type="crop_advisory",
    )
    assert retriever.search(interp2, top_k=3) == []
