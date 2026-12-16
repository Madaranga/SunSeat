from fastapi.testclient import TestClient
from app import main, providers
import httpx

client = TestClient(main.app)
trip = dict(start=[79.86, 6.93], end=[80.63, 7.29], departure="2026-12-16T08:00")


def test_inputs():
    assert client.get("/health").json()["status"] == "ok"
    for body in [
        {},
        dict(trip, end=trip["start"]),
        dict(trip, start=[180, 95]),
        dict(trip, departure="bad"),
    ]:
        assert client.post("/analysis", json=body).status_code == 422
    assert client.get("/search?q=x").status_code == 422
    assert (
        client.post(
            "/live", json=dict(previous=[0, 0], point=[0, 0], elapsed=1, accuracy=120)
        ).status_code
        == 422
    )


def test_outage(monkeypatch):
    def fail(*args, **kwargs):
        raise httpx.ReadTimeout("unavailable")

    monkeypatch.setattr(httpx, "request", fail)
    assert client.post("/route", json=trip).status_code == 503


def test_analysis(monkeypatch):
    # Minimal ORS test fixture
    monkeypatch.setenv("ORS_API_KEY", "fixture")
    monkeypatch.setattr(
        providers,
        "fetch",
        lambda *args: dict(
            features=[
                dict(
                    geometry=dict(coordinates=[trip["start"], trip["end"]]),
                    properties=dict(
                        segments=[
                            dict(
                                distance=100,
                                steps=[dict(way_points=[0, 1], duration=60)],
                            )
                        ]
                    ),
                )
            ]
        ),
    )
    assert len(client.post("/compare", json=trip).json()) == 3
    assert client.post("/analysis", json=trip).json()["seconds"] == 60


def test_gps():
    response = client.post(
        "/live", json=dict(previous=[0, 0], point=[0.001, 0], accuracy=5, elapsed=10)
    )
    assert response.json()["bearing"] == 90


def test_dst():
    gap = dict(trip, start=[-74, 40.71], departure="2026-03-08T02:30")
    assert client.post("/analysis", json=gap).status_code == 422


def test_cross_zone():
    from app.models import Trip
    from app.analysis import analyze

    t = Trip(**dict(trip, end=[-0.1276, 51.5072]))
    # Synthetic time zone conversion fixture
    d = analyze(
        t,
        dict(
            points=[t.start, t.end], steps=[(0, 1, 3600)], distance=1, provider="test"
        ),
    )
    assert d["destination"] == "Europe/London"
    assert d["arrival"].hour == 3 and d["arrival"].minute == 30


def test_malformed_provider(monkeypatch):
    monkeypatch.setattr(providers, "fetch", lambda *args: {})
    assert client.post("/route", json=trip).status_code == 502


def test_search_bias_keeps_worldwide_results(monkeypatch):
    from app import places

    def search(url, params):
        assert params["viewbox"] == "79.5,9.9,82.0,5.8"
        assert params["bounded"] == 0
        assert "countrycodes" not in params
        return [dict(display_name="London", lon="-0.1276", lat="51.5072")]

    monkeypatch.setattr(places, "fetch", search)
    monkeypatch.setattr(places, "next_request", 0)
    results = places.lookup.__wrapped__("london")
    assert results[0]["timezone"] == "Europe/London"


def test_autocomplete(monkeypatch):
    from app import places

    def features(url, params):
        assert url.endswith("/api/")
        assert params["q"] == "kal"
        return {"features": [
            {"properties": {"name": name, "city": city}, "geometry": {"coordinates": pt}}
            for name, city, pt in [
                ("Kal", "London", [-0.12, 51.5]),
                ("Kalutara", "Kalutara", [79.96, 6.58]),
                ("Kalutara", "Kalutara", [79.96, 6.58]),
            ]
        ]}

    monkeypatch.setattr(places, "fetch", features)
    places.suggest.cache_clear()
    assert client.get("/suggest?q=Ka").status_code == 422
    result = client.get("/suggest?q=Kal").json()
    assert [p["name"] for p in result] == ["Kalutara", "Kal, London"]
    places.suggest.cache_clear()


def test_boarding_time(monkeypatch):
    from datetime import datetime, UTC

    monkeypatch.setattr(main, "road", lambda pair: dict(
        points=[pair.start, pair.end], steps=[(0, 1, 300)], distance=1000, provider="test"
    ))
    before = datetime.now(UTC)
    data = client.post("/ride", json={"start": trip["start"], "end": trip["end"]}).json()
    assert before <= datetime.fromisoformat(data["departure"]) <= datetime.now(UTC)
    assert data["origin"] == "Asia/Colombo"
    assert len(data["segments"]) == 3
    assert data["best"] in ("left", "right", "either")
    assert client.post("/ride", json={"start": trip["start"], "end": trip["start"]}).status_code == 422
