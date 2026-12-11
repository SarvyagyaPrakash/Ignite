import asyncio
from datetime import datetime, timedelta, timezone

from bson import ObjectId

from app.database import create_mongo_client
from app.repositories.user_repository import UserRepository
from app.services.auth_service import AuthService


def _register_and_login(client, name: str, email: str, password: str) -> dict:
    reg = client.post(
        "/api/auth/register",
        json={"name": name, "email": email, "password": password},
    )
    assert reg.status_code == 201
    login = client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )
    assert login.status_code == 200
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def _create_admin_headers(client) -> dict:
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
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def _create_event(client, admin_headers: dict, **overrides) -> dict:
    payload = {
        "code": "BOOK-ME-1",
        "name": "Symphony Evening",
        "venue": "Symphony Hall",
        "category": "Music",
        "starts_at": "2027-10-10T18:00:00Z",
        "ticket_price": 400.0,
        "seats_available": 10,
    }
    payload.update(overrides)
    resp = client.post("/api/events", json=payload, headers=admin_headers)
    assert resp.status_code == 201
    return resp.json()


def test_my_bookings_requires_login(client):
    assert client.get("/api/bookings/me").status_code == 401


def test_my_bookings_returns_newest_first_with_event_details_and_can_cancel(client):
    admin_headers = _create_admin_headers(client)
    alice_headers = _register_and_login(
        client, "Alice", "alice@example.com", "strongpassword123"
    )
    bob_headers = _register_and_login(
        client, "Bob", "bob@example.com", "strongpassword123"
    )

    e1 = _create_event(client, admin_headers, code="E1", name="First Show")
    e2 = _create_event(client, admin_headers, code="E2", name="Second Show")

    b1 = client.post(
        f"/api/events/{e1['id']}/book", json={"tickets": 1}, headers=alice_headers
    )
    b2 = client.post(
        f"/api/events/{e2['id']}/book", json={"tickets": 2}, headers=alice_headers
    )
    # Bob's booking must not appear in Alice's list
    b_bob = client.post(
        f"/api/events/{e1['id']}/book", json={"tickets": 1}, headers=bob_headers
    )
    assert b1.status_code == 201
    assert b2.status_code == 201
    assert b_bob.status_code == 201

    me = client.get("/api/bookings/me", headers=alice_headers)
    assert me.status_code == 200
    items = me.json()
    assert [item["event_name"] for item in items] == ["Second Show", "First Show"]
    assert items[0]["venue"] == "Symphony Hall"
    assert items[0]["starts_at"] is not None
    assert items[0]["can_cancel"] is True


def test_cancel_booking_owner_only_once_returns_seats_and_keeps_name_after_delete(
    client,
):
    admin_headers = _create_admin_headers(client)
    alice_headers = _register_and_login(
        client, "Alice", "alice@example.com", "strongpassword123"
    )
    bob_headers = _register_and_login(
        client, "Bob", "bob@example.com", "strongpassword123"
    )
    event = _create_event(
        client, admin_headers, code="CANC-1", name="Cancel Test Show", seats_available=10
    )

    book = client.post(
        f"/api/events/{event['id']}/book", json={"tickets": 3}, headers=alice_headers
    )
    assert book.status_code == 201
    booking_id = book.json()["id"]

    # Another user gets 403
    assert (
        client.post(
            f"/api/bookings/{booking_id}/cancel", headers=bob_headers
        ).status_code
        == 403
    )

    # Owner cancels -> 200, status cancelled, seats returned
    cancelled = client.post(
        f"/api/bookings/{booking_id}/cancel", headers=alice_headers
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"

    listed = client.get("/api/events", headers=alice_headers).json()
    assert listed[0]["seats_available"] == 10

    # Cancelling a second time gives 409
    again = client.post(
        f"/api/bookings/{booking_id}/cancel", headers=alice_headers
    )
    assert again.status_code == 409

    # Deleting the event after cancellation succeeds, and cancelled booking keeps event_name
    assert (
        client.delete(f"/api/events/{event['id']}", headers=admin_headers).status_code
        == 204
    )
    me = client.get("/api/bookings/me", headers=alice_headers).json()
    assert len(me) == 1
    assert me[0]["event_name"] == "Cancel Test Show"
    assert me[0]["can_cancel"] is False


def test_cancel_booking_after_event_started_returns_409(client):
    admin_headers = _create_admin_headers(client)
    alice_headers = _register_and_login(
        client, "Alice", "alice@example.com", "strongpassword123"
    )
    event = _create_event(client, admin_headers, code="PAST-CANC", seats_available=10)
    book = client.post(
        f"/api/events/{event['id']}/book", json={"tickets": 1}, headers=alice_headers
    )
    assert book.status_code == 201
    booking_id = book.json()["id"]

    # Move event start time into the past
    async def _move_event_to_past():
        mongo_client, db_name = create_mongo_client()
        try:
            await mongo_client[db_name]["events"].update_one(
                {"_id": ObjectId(event["id"])},
                {
                    "$set": {
                        "starts_at": datetime.now(timezone.utc) - timedelta(hours=1)
                    }
                },
            )
        finally:
            await mongo_client.close()

    asyncio.run(_move_event_to_past())

    resp = client.post(f"/api/bookings/{booking_id}/cancel", headers=alice_headers)
    assert resp.status_code == 409


def test_cancel_unknown_booking_returns_404(client):
    alice_headers = _register_and_login(
        client, "Alice", "alice@example.com", "strongpassword123"
    )
    assert (
        client.post(
            "/api/bookings/507f1f77bcf86cd799439011/cancel", headers=alice_headers
        ).status_code
        == 404
    )
    assert (
        client.post("/api/bookings/not-an-id/cancel", headers=alice_headers).status_code
        == 404
    )
