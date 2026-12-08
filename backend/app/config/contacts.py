"""Centralized helpline and emergency contact configuration.

NOTE: Verify all helpline numbers periodically against official Government of India
and Government of Karnataka directories (see docs/sources.md for last verification date).
"""

from __future__ import annotations

from app.models.schemas import ContactItem

HELPLINE_DIRECTORY: dict[str, ContactItem] = {
    "erss_112": ContactItem(
        id="erss_112",
        name="ERSS National Emergency",
        number="112",
        tel_uri="tel:112",
        availability="24x7",
        category="emergency",
        description="Pan-India police, fire, and urgent emergency response.",
        source_url="https://112.gov.in/",
    ),
    "ambulance_108": ContactItem(
        id="ambulance_108",
        name="Arogya Kavacha Ambulance (Karnataka)",
        number="108",
        tel_uri="tel:108",
        availability="24x7",
        category="emergency",
        description="Free emergency medical & trauma ambulance dispatch in Karnataka.",
        source_url="https://karunadu.karnataka.gov.in/hfw",
    ),
    "poison_npic": ContactItem(
        id="poison_npic",
        name="National Poisons Information Centre (AIIMS)",
        number="1800-116-117",
        tel_uri="tel:1800116117",
        availability="24x7 (Toll-Free)",
        category="emergency",
        description="Immediate toxicology advice for pesticide or chemical poisoning.",
        source_url="https://www.aiims.edu/",
    ),
    "tele_manas": ContactItem(
        id="tele_manas",
        name="Tele-MANAS Mental Health Helpline",
        number="14416",
        tel_uri="tel:14416",
        availability="24x7 (Toll-Free)",
        category="emergency",
        description="Free, confidential tele-counseling & crisis support in regional languages.",
        source_url="https://telemanas.mohfw.gov.in/",
    ),
    "kisan_call_centre": ContactItem(
        id="kisan_call_centre",
        name="Kisan Call Centre (KCC)",
        number="1800-180-1551",
        tel_uri="tel:18001801551",
        availability="6:00 AM - 10:00 PM Daily (Toll-Free)",
        category="agri",
        description="Speak directly with agricultural experts in Kannada, Hindi, or English.",
        source_url="https://agriwelfare.gov.in/",
    ),
}


def get_contacts_by_ids(contact_ids: list[str]) -> list[ContactItem]:
    """Return ContactItem objects in order for valid IDs without duplicates."""
    seen: set[str] = set()
    items: list[ContactItem] = []
    for cid in contact_ids:
        if cid in HELPLINE_DIRECTORY and cid not in seen:
            seen.add(cid)
            items.append(HELPLINE_DIRECTORY[cid])
    return items


def get_all_contacts() -> list[ContactItem]:
    """Return all configured helplines."""
    return list(HELPLINE_DIRECTORY.values())
