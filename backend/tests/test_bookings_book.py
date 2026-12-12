import asyncio
from concurrent.futures import ThreadPoolExecutor

import pytest
from bson import ObjectId

from app.database import create_mongo_client
from app.repositories.user_repository import UserRepository
from app.services.auth_service import AuthService


def _get_admin_and_user_headers(client) -> tuple[dict, dict, str]:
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
    user_data = user_login.json()
    user_headers = {"Authorization": f"Bearer {user_data['access_token']}"}
    return admin_headers, user_headers, user_data["user"]["id"]


def _create_event(client, admin_headers: dict, **overrides) -> dict:
    payload = {
        "code": "BOOK-101",
        "name": "Concert Night",
        "venue": "City Hall",
        "category": "Music",
        "starts_at": "2027-07-01T19:00:00Z",
        "ticket_price": 250.0,
        "seats_available": 10,
    }
    payload.update(overrides)
    resp = client.post("/api/events", json=payload, headers=admin_headers)
    assert resp.status_code == 201
    return resp.json()


def test_book_requires_login(client):
    resp = client.post("/api/events/507f1f77bcf86cd799439011/book", json={"tickets": 1})
    assert resp.status_code == 401


def test_book_success_lowers_seats_stores_fields_and_keeps_total_after_price_change(
    client,
):
    admin_headers, user_headers, user_id = _get_admin_and_user_headers(client)
    event = _create_event(client, admin_headers, seats_available=10, ticket_price=250.0)

    resp = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 3},
        headers=user_headers,
    )
    assert resp.status_code == 201
    booking = resp.json()
    assert isinstance(booking["id"], str) and booking["id"]
    assert booking["user_id"] == user_id
    assert booking["event_id"] == event["id"]
    assert booking["event_name"] == "Concert Night"
    assert booking["tickets"] == 3
    assert booking["total_price"] == 750.0
    assert booking["booking_time"]
    assert booking["status"] == "confirmed"

    # Seats lowered
    listed = client.get("/api/events", headers=user_headers).json()
    assert listed[0]["seats_available"] == 7

    # Later price change on event does not alter stored booking total
    async def _change_event_price_and_read_booking():
        mongo_client, db_name = create_mongo_client()
        try:
            db = mongo_client[db_name]
            await db["events"].update_one(
                {"_id": ObjectId(event["id"])},
                {"$set": {"price_paise": 99900}},
            )
            return await db["bookings"].find_one({"_id": ObjectId(booking["id"])})
        finally:
            await mongo_client.close()

    stored = asyncio.run(_change_event_price_and_read_booking())
    assert stored is not None
    assert stored["total_price_paise"] == 75000


@pytest.mark.parametrize("bad_tickets", [0, -1, 1.5, "2", True, 1_000_001])
def test_book_invalid_ticket_counts_return_422(client, bad_tickets):
    admin_headers, user_headers, _ = _get_admin_and_user_headers(client)
    event = _create_event(client, admin_headers, seats_available=10)

    resp = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": bad_tickets},
        headers=user_headers,
    )
    assert resp.status_code == 422


def test_book_more_than_available_returns_409_and_changes_nothing(client):
    admin_headers, user_headers, _ = _get_admin_and_user_headers(client)
    event = _create_event(client, admin_headers, seats_available=5)

    resp = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 6},
        headers=user_headers,
    )
    assert resp.status_code == 409

    listed = client.get("/api/events", headers=user_headers).json()
    assert listed[0]["seats_available"] == 5


def test_book_past_event_returns_409_and_changes_nothing(client):
    admin_headers, user_headers, _ = _get_admin_and_user_headers(client)
    past_event = _create_event(
        client,
        admin_headers,
        code="PAST-BOOK",
        starts_at="2020-01-01T10:00:00Z",
        seats_available=10,
    )

    resp = client.post(
        f"/api/events/{past_event['id']}/book",
        json={"tickets": 1},
        headers=user_headers,
    )
    assert resp.status_code == 409


@pytest.mark.parametrize("bad_id", ["not-an-id", "507f1f77bcf86cd799439011"])
def test_book_unknown_or_bad_id_returns_404(client, bad_id):
    _, user_headers, _ = _get_admin_and_user_headers(client)
    resp = client.post(
        f"/api/events/{bad_id}/book",
        json={"tickets": 1},
        headers=user_headers,
    )
    assert resp.status_code == 404


def test_book_100_simultaneous_requests_on_10_seats_exactly_10_succeed(client):
    admin_headers, user_headers, _ = _get_admin_and_user_headers(client)
    event = _create_event(client, admin_headers, seats_available=10)

    def _book_one(_):
        return client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 1},
            headers=user_headers,
        ).status_code

    with ThreadPoolExecutor(max_workers=20) as pool:
        statuses = list(pool.map(_book_one, range(100)))

    assert statuses.count(201) == 10
    assert statuses.count(409) == 90

    listed = client.get("/api/events", headers=user_headers).json()
    assert listed[0]["seats_available"] == 0


def test_book_idempotency_key_returns_original_and_rejects_mismatched_details(client):
    admin_headers, user_headers, _ = _get_admin_and_user_headers(client)
    event = _create_event(client, admin_headers, seats_available=10)
    headers = {**user_headers, "Idempotency-Key": "idem-key-1"}

    first = client.post(
        f"/api/events/{event['id']}/book", json={"tickets": 2}, headers=headers
    )
    second = client.post(
        f"/api/events/{event['id']}/book", json={"tickets": 2}, headers=headers
    )
    assert first.status_code == 201
    assert second.status_code == 201
    assert second.json()["id"] == first.json()["id"]

    listed = client.get("/api/events", headers=user_headers).json()
    assert listed[0]["seats_available"] == 8

    mismatch = client.post(
        f"/api/events/{event['id']}/book", json={"tickets": 3}, headers=headers
    )
    assert mismatch.status_code == 409


def test_book_5_simultaneous_requests_with_same_idempotency_key_book_once(client):
    admin_headers, user_headers, _ = _get_admin_and_user_headers(client)
    event = _create_event(client, admin_headers, seats_available=10)
    headers = {**user_headers, "Idempotency-Key": "idem-concurrent-1"}

    def _book_same(_):
        resp = client.post(
            f"/api/events/{event['id']}/book",
            json={"tickets": 2},
            headers=headers,
        )
        return resp.status_code, resp.json().get("id")

    with ThreadPoolExecutor(max_workers=5) as pool:
        results = list(pool.map(_book_same, range(5)))

    assert all(status == 201 for status, _ in results)
    booking_ids = {bid for _, bid in results}
    assert len(booking_ids) == 1

    listed = client.get("/api/events", headers=user_headers).json()
    assert listed[0]["seats_available"] == 8


def test_same_idempotency_key_for_two_users_makes_two_bookings(client):
    admin_headers, alice_headers, _ = _get_admin_and_user_headers(client)
    event = _create_event(client, admin_headers, seats_available=10)

    bob_reg = client.post(
        "/api/auth/register",
        json={
            "name": "Bob",
            "email": "bob@example.com",
            "password": "strongpassword123",
        },
    )
    assert bob_reg.status_code == 201
    bob_login = client.post(
        "/api/auth/login",
        json={"email": "bob@example.com", "password": "strongpassword123"},
    )
    assert bob_login.status_code == 200
    bob_headers = {"Authorization": f"Bearer {bob_login.json()['access_token']}"}

    alice_resp = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 1},
        headers={**alice_headers, "Idempotency-Key": "shared-key"},
    )
    bob_resp = client.post(
        f"/api/events/{event['id']}/book",
        json={"tickets": 1},
        headers={**bob_headers, "Idempotency-Key": "shared-key"},
    )

    assert alice_resp.status_code == 201
    assert bob_resp.status_code == 201
    assert alice_resp.json()["id"] != bob_resp.json()["id"]

    listed = client.get("/api/events", headers=alice_headers).json()
    assert listed[0]["seats_available"] == 8
