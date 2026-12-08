"""FastAPI TestClient integration tests for all API endpoints and edge cases."""

import httpx
from fastapi.testclient import TestClient

from app.config.settings import Settings
from app.main import create_app
from app.tools.weather import WeatherTool


def _make_test_client(empty_geo: bool = False, timeout: bool = False, provider: str = "offline") -> TestClient:
    def handler(request: httpx.Request) -> httpx.Response:
        if timeout:
            raise httpx.ReadTimeout("timeout", request=request)
        if "geocoding-api.open-meteo.com" in str(request.url):
            if empty_geo:
                return httpx.Response(200, json={"results": []})
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "name": "Mandya",
                            "latitude": 12.52,
                            "longitude": 76.90,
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
                    "temperature_2m_max": [29.0, 28.5, 29.0],
                    "temperature_2m_min": [17.0, 17.2, 17.5],
                    "precipitation_probability_max": [10, 15, 5],
                    "precipitation_sum": [0.0, 0.0, 0.0],
                    "wind_speed_10m_max": [8.0, 9.0, 7.0],
                }
            },
        )

    w_tool = WeatherTool(http_client=httpx.Client(transport=httpx.MockTransport(handler)))
    cfg = Settings(llm_provider=provider, openai_api_key="")
    return TestClient(create_app(settings=cfg, weather_tool=w_tool))


def test_health_and_meta_endpoints():
    client = _make_test_client()
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"
    assert health.json()["kb_entries_loaded"] >= 20

    meta = client.get("/api/meta")
    assert meta.status_code == 200
    body = meta.json()
    assert len(body["districts"]) == 31
    assert len(body["crops"]) >= 13
    assert len(body["contacts"]) >= 5


def test_weather_endpoint_success_unknown_and_timeout():
    ok_client = _make_test_client()
    r_ok = ok_client.get("/api/weather?location=Mandya")
    assert r_ok.status_code == 200
    assert r_ok.json()["location_resolved"].startswith("Mandya")

    unk_client = _make_test_client(empty_geo=True)
    r_unk = unk_client.get("/api/weather?location=UnknownPlace123")
    assert r_unk.status_code == 404

    to_client = _make_test_client(timeout=True)
    r_to = to_client.get("/api/weather?location=Mandya")
    assert r_to.status_code == 504


def test_chat_demo_scenarios():
    client = _make_test_client()

    # 1. Ragi blast
    r1 = client.post(
        "/api/chat",
        json={"message": "My ragi leaves have spindle-shaped spots, what should I do?", "location": "Mandya", "crop": "ragi"},
    )
    assert r1.status_code == 200
    d1 = r1.json()
    assert d1["emergency"] is False
    assert d1["cards"][0]["id"] == "kb_ragi_blast"
    assert d1["cards"][0]["source_url"]

    # 2. Spray tomorrow with weather tool
    r2 = client.post(
        "/api/chat",
        json={"message": "Can I spray tomorrow?", "location": "Mandya", "crop": "ragi", "context_type": "weather"},
    )
    assert r2.status_code == 200
    d2 = r2.json()
    assert "get_weather_forecast" in d2["tools_used"]
    assert d2["weather"] is not None

    # 3. PMFBY scheme
    r3 = client.post("/api/chat", json={"message": "How to apply for crop insurance?"})
    assert r3.status_code == 200
    assert r3.json()["cards"][0]["id"] == "kb_scheme_pmfby"

    # 4. Emergency pesticide poisoning bypasses model and retrieval
    r4 = client.post("/api/chat", json={"message": "My brother drank pesticide by mistake"})
    assert r4.status_code == 200
    d4 = r4.json()
    assert d4["emergency"] is True
    assert d4["provider"] == "safety_rules_only"
    assert d4["pipeline_trace"]["model_bypassed"] is True
    assert d4["pipeline_trace"]["retrieval_skipped"] is True
    assert any(c["number"] == "1800-116-117" for c in d4["contacts"])

    # 5. Demo tomato price
    r5 = client.post("/api/chat", json={"message": "What is the price of tomato today?", "location": "Kolar", "crop": "tomato"})
    assert r5.status_code == 200
    d5 = r5.json()
    assert d5["demo_market"][0]["is_demo"] is True

    # 6. Out-of-KB question -> honest no-match + KCC
    r6 = client.post("/api/chat", json={"message": "How do I configure a Kubernetes ingress controller?"})
    assert r6.status_code == 200
    d6 = r6.json()
    assert d6["no_match"] is True
    assert any(c["number"] == "1800-180-1551" for c in d6["contacts"])


def test_chat_edge_cases_empty_long_and_missing_openai_key():
    client = _make_test_client()
    r_empty = client.post("/api/chat", json={"message": "   "})
    assert r_empty.status_code == 200
    assert "enter your farming question" in r_empty.json()["reply"].lower()

    r_long = client.post("/api/chat", json={"message": "x" * 1600})
    assert r_long.status_code == 200
    assert "too long" in r_long.json()["reply"].lower()

    openai_client = _make_test_client(provider="openai")
    r_oa = openai_client.post("/api/chat", json={"message": "How to manage ragi blast?"})
    assert r_oa.status_code == 503
    assert "OPENAI_API_KEY" in r_oa.json()["detail"]
