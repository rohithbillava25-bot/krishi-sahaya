"""Unit tests for weather (mocked HTTP), helpline contacts, and demo market tools."""

import httpx
import pytest

from app.tools.contacts import get_helpline_contacts
from app.tools.demo_market import get_mandi_prices_demo
from app.tools.weather import (
    WeatherLocationNotFoundError,
    WeatherServiceError,
    WeatherTool,
)


def _mock_transport(rain_prob: int = 10, wind: float = 8.0, empty_geo: bool = False, timeout: bool = False):
    def handler(request: httpx.Request) -> httpx.Response:
        if timeout:
            raise httpx.ReadTimeout("simulated timeout", request=request)
        if "geocoding-api.open-meteo.com" in str(request.url):
            if empty_geo:
                return httpx.Response(200, json={"results": []})
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "name": "Mandya",
                            "latitude": 12.5218,
                            "longitude": 76.8951,
                            "country_code": "IN",
                            "country": "India",
                            "admin1": "Karnataka",
                        }
                    ]
                },
            )
        return httpx.Response(
            200,
            json={
                "daily": {
                    "time": ["2026-12-07", "2026-12-08", "2026-12-09"],
                    "temperature_2m_max": [29.0, 28.5, 29.2],
                    "temperature_2m_min": [17.0, 16.8, 17.5],
                    "precipitation_probability_max": [rain_prob, rain_prob, 5],
                    "precipitation_sum": [8.5 if rain_prob >= 60 else 0.0, 0.0, 0.0],
                    "wind_speed_10m_max": [wind, wind, 7.0],
                }
            },
        )

    return httpx.MockTransport(handler)


def test_weather_dry_window_and_cache():
    client = httpx.Client(transport=_mock_transport(rain_prob=10, wind=8.0))
    tool = WeatherTool(http_client=client, cache_ttl_seconds=600)

    first = tool.get_weather_forecast("Mandya", days=3)
    assert first.location_resolved == "Mandya, Karnataka, India"
    assert len(first.days) == 3
    assert "morning spraying" in first.farm_advice.lower()
    assert first.cached is False

    second = tool.get_weather_forecast("Mandya", days=3)
    assert second.cached is True


def test_weather_rain_advises_delaying_spray():
    client = httpx.Client(transport=_mock_transport(rain_prob=75, wind=9.0))
    tool = WeatherTool(http_client=client)
    res = tool.get_weather_forecast("Mandya", days=3)
    assert "delay" in res.farm_advice.lower()


def test_weather_unknown_location_raises():
    client = httpx.Client(transport=_mock_transport(empty_geo=True))
    tool = WeatherTool(http_client=client)
    with pytest.raises(WeatherLocationNotFoundError):
        tool.get_weather_forecast("NoSuchVillageXYZ", days=3)


def test_weather_timeout_raises():
    client = httpx.Client(transport=_mock_transport(timeout=True))
    tool = WeatherTool(http_client=client)
    with pytest.raises(WeatherServiceError):
        tool.get_weather_forecast("Mandya", days=3)


def test_helpline_contacts_and_demo_market():
    agri_contacts = get_helpline_contacts("crop_advisory")
    assert any(c.number == "1800-180-1551" for c in agri_contacts)

    emergency_contacts = get_helpline_contacts("emergency")
    assert any(c.number == "1800-116-117" for c in emergency_contacts)

    demo = get_mandi_prices_demo("tomato", "Mandya")
    assert len(demo) == 1
    assert demo[0].is_demo is True
    assert "DEMO DATA ONLY" in demo[0].disclaimer
