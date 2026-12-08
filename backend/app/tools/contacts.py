"""Helpline contact lookup tool."""

from __future__ import annotations

from app.config.contacts import get_contacts_by_ids
from app.models.schemas import ContactItem


def get_helpline_contacts(topic: str) -> list[ContactItem]:
    """Return appropriate escalation contacts for the given topic."""
    topic_norm = (topic or "").lower()
    if topic_norm == "emergency":
        return get_contacts_by_ids(
            ["erss_112", "ambulance_108", "poison_npic", "tele_manas", "kisan_call_centre"]
        )
    return get_contacts_by_ids(["kisan_call_centre", "erss_112"])
