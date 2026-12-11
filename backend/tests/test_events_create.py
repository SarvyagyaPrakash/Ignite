import asyncio

import pytest

from app.database import create_mongo_client
from app.repositories.user_repository import UserRepository
from app.services.auth_service import AuthService

EVENTS_URL = "/api/events"


def _valid_event_payload(**overrides) -> dict:
    payload = {
        "code": "EVT-101",
        "name": "Summer Music Fest",
        "venue": "Main Arena",
        "category": "Music",
        "starts_at": "2027-06-15T18:30:00Z",
        "ticket_price": 499.50,
        "seats_available": 100,
    }
    payload.update(overrides)
    return payload


def _create_admin_and_get_token(client) -> str:
    async def _seed():
        mongo_client, db_name = create_mongo_client()
        try:
            service = AuthService(UserRepository(mongo_client[db_name]))
            await service.create_or_promote_admin(
                "Admin", "admin@example.com", "adminpassword123"
            )
        finally:
            await mongo_client.close()

    asyncio.run(_seed())
    login = client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "adminpassword123"},
    )
    assert login.status_code == 200
    return login.json()["access_token"]


def _create_user_and_get_token(client) -> str:
    reg = client.post(
        "/api/auth/register",
        json={
            "name": "Alice",
            "email": "alice@example.com",
            "password": "strongpassword123",
        },
    )
    assert reg.status_code == 201
    login = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "strongpassword123"},
    )
    assert login.status_code == 200
    return login.json()["access_token"]


def test_create_event_admin_returns_201(client):
    token = _create_admin_and_get_token(client)
    response = client.post(
        EVENTS_URL,
        json=_valid_event_payload(),
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 201
    data = response.json()
    assert isinstance(data["id"], str) and data["id"]
    assert data["code"] == "evt-101"
    assert data["name"] == "Summer Music Fest"
    assert data["venue"] == "Main Arena"
    assert data["category"] == "music"
    assert data["ticket_price"] == 499.5
    assert data["seats_available"] == 100


def test_create_event_normal_user_returns_403(client):
    token = _create_user_and_get_token(client)
    response = client.post(
        EVENTS_URL,
        json=_valid_event_payload(),
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 403


def test_create_event_without_token_returns_401(client):
    response = client.post(EVENTS_URL, json=_valid_event_payload())
    assert response.status_code == 401


def test_create_event_duplicate_code_any_case_returns_409_with_clear_message(client):
    token = _create_admin_and_get_token(client)
    headers = {"Authorization": f"Bearer {token}"}

    first = client.post(EVENTS_URL, json=_valid_event_payload(code="CONF-2027"), headers=headers)
    assert first.status_code == 201

    duplicate = client.post(
        EVENTS_URL,
        json=_valid_event_payload(code="  conf-2027  "),
        headers=headers,
    )
    assert duplicate.status_code == 409
    assert "code" in duplicate.json()["detail"].lower()


@pytest.mark.parametrize("field", ["code", "name", "venue", "category"])
def test_create_event_blank_fields_return_422(client, field):
    token = _create_admin_and_get_token(client)
    response = client.post(
        EVENTS_URL,
        json=_valid_event_payload(**{field: "   "}),
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 422


def test_create_event_negative_price_returns_422(client):
    token = _create_admin_and_get_token(client)
    response = client.post(
        EVENTS_URL,
        json=_valid_event_payload(ticket_price=-10),
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 422


@pytest.mark.parametrize("bad_seats", [-1, 10.5])
def test_create_event_negative_or_decimal_seats_return_422(client, bad_seats):
    token = _create_admin_and_get_token(client)
    response = client.post(
        EVENTS_URL,
        json=_valid_event_payload(seats_available=bad_seats),
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 422


def test_create_event_date_without_timezone_returns_422(client):
    token = _create_admin_and_get_token(client)
    response = client.post(
        EVENTS_URL,
        json=_valid_event_payload(starts_at="2027-06-15T18:30:00"),
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 422
