"""Smoke tests for the API skeleton (no database required)."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_ping() -> None:
    response = client.get("/api/ping")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"


def test_openapi_available() -> None:
    response = client.get("/docs")
    assert response.status_code == 200
