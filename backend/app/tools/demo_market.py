"""Clearly labelled DEMO market price & service status tool (never presented as real live data)."""

from __future__ import annotations

from app.models.schemas import DemoMarketItem

_DEMO_PRICES: dict[str, dict[str, int]] = {
    "tomato": {"min": 900, "max": 1600, "modal": 1250},
    "onion": {"min": 1400, "max": 2300, "modal": 1850},
    "ragi": {"min": 2800, "max": 3500, "modal": 3150},
    "paddy": {"min": 2100, "max": 2650, "modal": 2350},
    "maize": {"min": 1900, "max": 2350, "modal": 2120},
    "chickpea": {"min": 4800, "max": 5800, "modal": 5300},
    "groundnut": {"min": 5200, "max": 6400, "modal": 5800},
    "sunflower": {"min": 4900, "max": 5900, "modal": 5400},
}


def get_mandi_prices_demo(crop: str, location: str = "Mandya") -> list[DemoMarketItem]:
    """Return clearly flagged sample/demo mandi rates to demonstrate live-feed pattern."""
    crop_key = (crop or "tomato").lower()
    if crop_key == "general" or crop_key not in _DEMO_PRICES:
        crop_key = "tomato"
    row = _DEMO_PRICES[crop_key]
    market_name = f"{location} APMC (Sample Demo)"
    return [
        DemoMarketItem(
            commodity=crop_key.capitalize(),
            market=market_name,
            modal_price_inr_per_quintal=row["modal"],
            min_price_inr_per_quintal=row["min"],
            max_price_inr_per_quintal=row["max"],
            is_demo=True,
            disclaimer=(
                "DEMO DATA ONLY — Illustrative sample values, NOT live APMC rates. "
                "Verify actual daily rates on https://agmarknet.gov.in/ or at your local APMC mandi."
            ),
        )
    ]
