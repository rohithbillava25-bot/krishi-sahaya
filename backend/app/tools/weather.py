"""Open-Meteo weather forecast tool with caching, timeout handling, and farm advice."""

from __future__ import annotations

import time
from datetime import datetime, timezone
from typing import Any

import httpx

from app.models.schemas import WeatherDay, WeatherSummary

GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"


class WeatherError(RuntimeError):
    """Base error for weather lookups."""


class WeatherLocationNotFoundError(WeatherError):
    """Raised when geocoding finds no matching location."""


class WeatherServiceError(WeatherError):
    """Raised on network timeouts or upstream HTTP failures."""


class WeatherTool:
    """Weather tool wrapping Open-Meteo geocoding + forecast APIs with TTL cache."""

    def __init__(
        self,
        timeout_seconds: float = 6.0,
        cache_ttl_seconds: int = 600,
        http_client: httpx.Client | None = None,
    ) -> None:
        self.timeout_seconds = timeout_seconds
        self.cache_ttl_seconds = cache_ttl_seconds
        self._client = http_client
        self._cache: dict[tuple[str, int], tuple[float, WeatherSummary]] = {}

    def clear_cache(self) -> None:
        self._cache.clear()

    def _get_json(self, url: str, params: dict[str, Any]) -> dict[str, Any]:
        try:
            if self._client is not None:
                resp = self._client.get(url, params=params, timeout=self.timeout_seconds)
            else:
                with httpx.Client(timeout=self.timeout_seconds) as client:
                    resp = client.get(url, params=params)
            resp.raise_for_status()
            return resp.json()
        except httpx.TimeoutException as exc:
            raise WeatherServiceError("Weather service timed out") from exc
        except httpx.HTTPError as exc:
            raise WeatherServiceError(f"Weather service error: {exc}") from exc
        except ValueError as exc:
            raise WeatherServiceError("Invalid JSON received from weather service") from exc

    @staticmethod
    def _derive_farm_advice(days: list[WeatherDay]) -> str:
        if not days:
            return "Check local conditions before spraying or irrigating."

        next_two = days[:2]
        max_rain_prob = max(d.precipitation_prob_max for d in next_two)
        total_rain_mm = sum(d.precipitation_sum_mm for d in next_two)
        max_wind = max(d.wind_speed_max_kmh for d in next_two)
        min_temp = min(d.temp_min_c for d in next_two)

        if max_rain_prob >= 60 or total_rain_mm >= 5.0:
            return (
                f"Rain is likely over the next 48 hours (up to {max_rain_prob}% chance, {total_rain_mm:.1f} mm). "
                "Delay pesticide/fungicide spraying and fertilizer top-dressing so inputs do not wash off, "
                "and keep field drains clear."
            )
        if max_wind >= 20.0:
            return (
                f"Wind speeds may reach {max_wind:.0f} km/h. Avoid spraying during windy afternoon hours "
                "to prevent chemical drift; spray only during calm early morning hours if needed."
            )
        if max_rain_prob >= 30 or total_rain_mm >= 1.5:
            return (
                f"Light rain is possible ({max_rain_prob}% chance). Prefer morning spraying only if skies "
                "stay clear for 4–6 hours, and monitor morning dew for leaf spots."
            )
        if min_temp <= 14.0:
            return (
                f"Dry weather with cool nights (down to {min_temp:.1f}°C) and low rain risk ({max_rain_prob}%). "
                "Good window for morning spraying before 10 AM and light evening/morning irrigation for winter crops."
            )
        return (
            f"Dry, calm conditions expected (rain chance {max_rain_prob}%, wind up to {max_wind:.0f} km/h). "
            "Suitable window for morning spraying before 10 AM, harvesting/drying, or scheduled irrigation."
        )

    def get_weather_forecast(self, location: str, days: int = 3) -> WeatherSummary:
        """Fetch forecast for location and return WeatherSummary with farm advice."""
        clean_loc = (location or "").strip()
        if not clean_loc:
            raise WeatherLocationNotFoundError("Please provide a valid district or town name.")

        days = max(1, min(int(days), 7))
        cache_key = (clean_loc.lower(), days)
        now = time.monotonic()

        cached_item = self._cache.get(cache_key)
        if cached_item is not None:
            expires_at, summary = cached_item
            if now < expires_at:
                return summary.model_copy(update={"cached": True})

        geo_data = self._get_json(
            GEOCODING_URL,
            {"name": clean_loc, "count": 5, "language": "en", "format": "json"},
        )
        results = geo_data.get("results") or []
        if not results:
            raise WeatherLocationNotFoundError(f"Could not find location '{clean_loc}'.")

        # Prefer Indian matches when multiple global places share a name
        chosen = next(
            (r for r in results if str(r.get("country_code", "")).upper() == "IN"),
            results[0],
        )
        lat = float(chosen["latitude"])
        lon = float(chosen["longitude"])
        admin1 = chosen.get("admin1") or ""
        country = chosen.get("country") or ""
        resolved_parts = [str(chosen.get("name", clean_loc))]
        if admin1 and admin1.lower() != resolved_parts[0].lower():
            resolved_parts.append(str(admin1))
        if country:
            resolved_parts.append(str(country))
        resolved_name = ", ".join(resolved_parts)

        forecast_data = self._get_json(
            FORECAST_URL,
            {
                "latitude": lat,
                "longitude": lon,
                "daily": (
                    "temperature_2m_max,temperature_2m_min,"
                    "precipitation_probability_max,precipitation_sum,wind_speed_10m_max"
                ),
                "timezone": "auto",
                "forecast_days": days,
            },
        )
        daily = forecast_data.get("daily") or {}
        dates = daily.get("time") or []
        t_max = daily.get("temperature_2m_max") or []
        t_min = daily.get("temperature_2m_min") or []
        p_prob = daily.get("precipitation_probability_max") or []
        p_sum = daily.get("precipitation_sum") or []
        wind = daily.get("wind_speed_10m_max") or []

        weather_days: list[WeatherDay] = []
        for idx, dt in enumerate(dates[:days]):
            weather_days.append(
                WeatherDay(
                    date=str(dt),
                    temp_min_c=float(t_min[idx]) if idx < len(t_min) and t_min[idx] is not None else 0.0,
                    temp_max_c=float(t_max[idx]) if idx < len(t_max) and t_max[idx] is not None else 0.0,
                    precipitation_prob_max=int(p_prob[idx]) if idx < len(p_prob) and p_prob[idx] is not None else 0,
                    precipitation_sum_mm=float(p_sum[idx]) if idx < len(p_sum) and p_sum[idx] is not None else 0.0,
                    wind_speed_max_kmh=float(wind[idx]) if idx < len(wind) and wind[idx] is not None else 0.0,
                )
            )

        summary = WeatherSummary(
            location_resolved=resolved_name,
            latitude=lat,
            longitude=lon,
            days=weather_days,
            farm_advice=self._derive_farm_advice(weather_days),
            fetched_at=datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
            cached=False,
        )
        self._cache[cache_key] = (now + self.cache_ttl_seconds, summary)
        return summary
