from fastapi.testclient import TestClient

from app.database import get_database_checker
from app.main import app


def test_health_returns_ok_when_database_is_reachable(monkeypatch):
    monkeypatch.setenv("DATABASE_NAME", "ticket_booking_test")

    with TestClient(app) as client:
        response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}


def test_health_returns_503_when_database_is_unreachable(monkeypatch):
    monkeypatch.setenv("DATABASE_NAME", "ticket_booking_test")

    async def fake_check() -> bool:
        return False

    def override_get_database_checker():
        return fake_check

    app.dependency_overrides[get_database_checker] = override_get_database_checker
    try:
        with TestClient(app) as client:
            response = client.get("/api/health")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 503
    assert response.json() == {"status": "error", "database": "disconnected"}
