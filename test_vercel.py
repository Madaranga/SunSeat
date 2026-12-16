"""Smoke checks for the same-origin Vercel function, without external requests."""
from fastapi.testclient import TestClient

from api.server import app


def test_vercel_entry():
    with TestClient(app) as client:
        assert client.get("/api/health").json() == {"status": "ok"}
        assert "/api/openapi.json" in client.get("/api/docs").text
        assert "/analysis" in client.get("/api/openapi.json").json()["paths"]
        assert client.post("/api/analysis", json={}).status_code == 422
