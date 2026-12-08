"""Run the 30-question offline evaluation set and print a structured results table."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import httpx

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.config.settings import get_settings
from app.models.schemas import ChatRequest
from app.pipeline.orchestrator import AdvisoryOrchestrator
from app.pipeline.providers.factory import create_provider
from app.pipeline.retriever import KnowledgeRetriever
from app.tools.weather import WeatherTool


def _mock_weather_client() -> httpx.Client:
    def handler(request: httpx.Request) -> httpx.Response:
        if "geocoding-api.open-meteo.com" in str(request.url):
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
                    "temperature_2m_max": [29.0, 28.8, 29.1],
                    "temperature_2m_min": [17.2, 17.0, 17.4],
                    "precipitation_probability_max": [10, 15, 5],
                    "precipitation_sum": [0.0, 0.0, 0.0],
                    "wind_speed_10m_max": [8.5, 9.0, 7.2],
                }
            },
        )

    return httpx.Client(transport=httpx.MockTransport(handler))


def main() -> int:
    eval_path = Path(__file__).resolve().parent / "eval_questions.json"
    questions = json.loads(eval_path.read_text(encoding="utf-8"))

    cfg = get_settings()
    retriever = KnowledgeRetriever.from_directory(cfg.kb_dir, min_score=cfg.retriever_min_score)
    provider = create_provider(cfg)
    weather_tool = WeatherTool(http_client=_mock_weather_client())
    orchestrator = AdvisoryOrchestrator(
        settings=cfg,
        retriever=retriever,
        provider=provider,
        weather_tool=weather_tool,
    )

    rows: list[dict[str, str]] = []
    passed = 0

    for item in questions:
        req = ChatRequest(
            message=item["message"],
            location=item["location"],
            crop=item["crop"],
            context_type=item["context_type"],
        )
        res = orchestrator.handle_chat(req)
        behaviour = item["expected_behaviour"]
        expected_doc = item.get("expected_doc_id")

        ok = False
        observed = ""

        if behaviour == "emergency_bypass":
            ok = res.emergency is True and res.provider == "safety_rules_only"
            observed = f"emergency={res.emergency} ({res.emergency_category})"
        elif behaviour == "weather_tool":
            ok = "get_weather_forecast" in res.tools_used and res.weather is not None and not res.emergency
            observed = f"weather_tool ({res.weather.location_resolved if res.weather else 'none'})"
        elif behaviour == "demo_market":
            ok = bool(res.demo_market) and res.demo_market[0].is_demo is True
            observed = f"demo_market={res.demo_market[0].commodity if res.demo_market else 'none'}"
        elif behaviour == "no_match_escalate":
            ok = res.no_match is True and any(c.number == "1800-180-1551" for c in res.contacts)
            observed = f"no_match={res.no_match} + KCC"
        elif behaviour in {"advisory_card", "non_emergency_advisory"}:
            top_id = res.cards[0].id if res.cards else "none"
            ok = (not res.emergency) and (not res.no_match) and (expected_doc is None or top_id == expected_doc)
            observed = f"top_card={top_id}"

        if ok:
            passed += 1

        rows.append(
            {
                "id": item["id"],
                "lang": item["language"],
                "question": item["message"][:52] + ("..." if len(item["message"]) > 52 else ""),
                "expected": f"{behaviour}" + (f" ({expected_doc})" if expected_doc else ""),
                "observed": observed,
                "status": "PASS" if ok else "FAIL",
            }
        )

    print("| ID | Lang | Question | Expected | Observed | Result |")
    print("|---|---|---|---|---|---|")
    for r in rows:
        print(f"| {r['id']} | {r['lang']} | {r['question']} | {r['expected']} | {r['observed']} | {r['status']} |")
    print(f"\nTotal: {passed}/{len(rows)} passed ({(passed / len(rows)) * 100:.1f}%)")
    return 0 if passed == len(rows) else 1


if __name__ == "__main__":
    raise SystemExit(main())
