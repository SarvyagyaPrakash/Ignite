import asyncio

import pytest

from app.database import create_mongo_client
from app.repositories.user_repository import UserRepository
from app.services.auth_service import AuthService


def _get_admin_and_user_headers(client) -> tuple[dict, dict]:
    async def _seed_admin():
        mongo_client, db_name = create_mongo_client()
        try:
            service = AuthService(UserRepository(mongo_client[db_name]))
            await service.create_or_promote_admin(
                "Admin", "admin@example.com", "adminpassword123"
            )
        finally:
            await mongo_client.close()

    asyncio.run(_seed_admin())
    admin_login = client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "adminpassword123"},
    )
    assert admin_login.status_code == 200
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    reg = client.post(
        "/api/auth/register",
        json={
            "name": "Alice",
            "email": "alice@example.com",
            "password": "strongpassword123",
        },
    )
    assert reg.status_code == 201
    user_login = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "strongpassword123"},
    )
    assert user_login.status_code == 200
    user_headers = {"Authorization": f"Bearer {user_login.json()['access_token']}"}
    return admin_headers, user_headers


def _create_event(client, admin_headers: dict, **overrides) -> dict:
    payload = {
        "code": "EVT-200",
        "name": "Jazz Night",
        "venue": "Blue Note",
        "category": "Music",
        "starts_at": "2027-08-10T19:00:00Z",
        "ticket_price": 300.0,
        "seats_available": 20,
    }
    payload.update(overrides)
    resp = client.post("/api/events", json=payload, headers=admin_headers)
    assert resp.status_code == 201
    return resp.json()


def test_add_seats_admin_succeeds_and_user_forbidden(client):
    admin_headers, user_headers = _get_admin_and_user_headers(client)
    event = _create_event(client, admin_headers, seats_available=20)

    user_resp = client.post(
        f"/api/events/{event['id']}/add-seats",
        json={"seats": 5},
        headers=user_headers,
    )
    assert user_resp.status_code == 403

    no_auth = client.post(
        f"/api/events/{event['id']}/add-seats",
        json={"seats": 5},
    )
    assert no_auth.status_code == 401

    admin_resp = client.post(
        f"/api/events/{event['id']}/add-seats",
        json={"seats": 15},
        headers=admin_headers,
    )
    assert admin_resp.status_code == 200
    assert admin_resp.json()["seats_available"] == 35


@pytest.mark.parametrize("bad_seats", [0, -5, 2.5, True, "5", 1_000_001])
def test_add_seats_invalid_values_return_422(client, bad_seats):
    admin_headers, _ = _get_admin_and_user_headers(client)
    event = _create_event(client, admin_headers)

    resp = client.post(
        f"/api/events/{event['id']}/add-seats",
        json={"seats": bad_seats},
        headers=admin_headers,
    )
    assert resp.status_code == 422


@pytest.mark.parametrize("bad_id", ["not-an-id", "507f1f77bcf86cd799439011"])
def test_add_seats_unknown_or_bad_id_returns_404(client, bad_id):
    admin_headers, _ = _get_admin_and_user_headers(client)
    resp = client.post(
        f"/api/events/{bad_id}/add-seats",
        json={"seats": 5},
        headers=admin_headers,
    )
    assert resp.status_code == 404


def test_update_event_admin_only_and_rejects_seats_and_duplicate_code(client):
    admin_headers, user_headers = _get_admin_and_user_headers(client)
    first = _create_event(client, admin_headers, code="UPD-1")
    second = _create_event(client, admin_headers, code="UPD-2")

    update_payload = {
        "code": "UPD-1-NEW",
        "name": "Jazz Night Updated",
        "venue": "Grand Hall",
        "category": "Jazz",
        "starts_at": "2027-09-10T20:00:00Z",
        "ticket_price": 450.5,
    }

    assert (
        client.put(
            f"/api/events/{first['id']}",
            json=update_payload,
            headers=user_headers,
        ).status_code
        == 403
    )

    with_seats = {**update_payload, "seats_available": 999}
    assert (
        client.put(
            f"/api/events/{first['id']}",
            json=with_seats,
            headers=admin_headers,
        ).status_code
        == 422
    )

    dup_code = {**update_payload, "code": second["code"]}
    assert (
        client.put(
            f"/api/events/{first['id']}",
            json=dup_code,
            headers=admin_headers,
        ).status_code
        == 409
    )

    ok = client.put(
        f"/api/events/{first['id']}",
        json=update_payload,
        headers=admin_headers,
    )
    assert ok.status_code == 200
    assert ok.json()["code"] == "upd-1-new"
    assert ok.json()["seats_available"] == 20


def test_delete_event_protection_blocks_confirmed_bookings_and_allows_unbooked(client):
    admin_headers, user_headers = _get_admin_and_user_headers(client)
    event = _create_event(client, admin_headers, code="DEL-1", seats_available=10)

    # Normal user cannot delete
    assert (
        client.delete(f"/api/events/{event['id']}", headers=user_headers).status_code
        == 403
    )

    # Book a ticket -> event now has a confirmed booking
    book = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 2},
        headers=user_headers,
    )
    assert book.status_code == 201
    booking_id = book.json()["id"]

    # Delete blocked with 409
    blocked = client.delete(f"/api/events/{event['id']}", headers=admin_headers)
    assert blocked.status_code == 409

    # Cancel booking -> now event has no confirmed bookings
    cancel = client.post(
        f"/api/bookings/{booking_id}/cancel", headers=user_headers
    )
    assert cancel.status_code == 200

    # Now delete succeeds
    deleted = client.delete(f"/api/events/{event['id']}", headers=admin_headers)
    assert deleted.status_code == 204

    # Unknown id returns 404
    assert (
        client.delete(
            "/api/events/507f1f77bcf86cd799439011", headers=admin_headers
        ).status_code
        == 404
    )
