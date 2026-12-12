import asyncio

from app.database import create_mongo_client
from app.repositories.user_repository import UserRepository
from app.services.auth_service import AuthService

EVENTS_URL = "/api/events"
SEARCH_URL = "/api/events/search"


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


def _seed_sample_events(client, admin_headers: dict) -> None:
    events = [
        {
            "code": "PAST-1",
            "name": "Old Concert",
            "venue": "Historic Hall",
            "category": "Music",
            "starts_at": "2020-01-10T18:00:00Z",
            "ticket_price": 200,
            "seats_available": 50,
        },
        {
            "code": "SOON-1",
            "name": "Summer Music Fest",
            "venue": "Main Arena",
            "category": "Music",
            "starts_at": "2027-06-15T18:00:00Z",
            "ticket_price": 500,
            "seats_available": 100,
        },
        {
            "code": "LATER-1",
            "name": "Tech Summit",
            "venue": "Convention Center",
            "category": "Tech",
            "starts_at": "2028-03-20T09:00:00Z",
            "ticket_price": 1200,
            "seats_available": 200,
        },
        {
            "code": "REGEX-1",
            "name": "Rock .* Live",
            "venue": "Downtown Club",
            "category": "Music",
            "starts_at": "2027-09-01T20:00:00Z",
            "ticket_price": 300,
            "seats_available": 80,
        },
    ]
    for event in events:
        resp = client.post(EVENTS_URL, json=event, headers=admin_headers)
        assert resp.status_code == 201


def test_list_and_search_require_login(client):
    assert client.get(EVENTS_URL).status_code == 401
    assert client.get(SEARCH_URL).status_code == 401


def test_list_events_returns_only_upcoming_soonest_first(client):
    admin_headers, user_headers = _get_admin_and_user_headers(client)
    _seed_sample_events(client, admin_headers)

    response = client.get(EVENTS_URL, headers=user_headers)
    assert response.status_code == 200
    codes = [e["code"] for e in response.json()]
    assert codes == ["soon-1", "regex-1", "later-1"]


def test_search_by_partial_name_and_venue_ignoring_case(client):
    admin_headers, user_headers = _get_admin_and_user_headers(client)
    _seed_sample_events(client, admin_headers)

    by_name = client.get(f"{SEARCH_URL}?name=music", headers=user_headers)
    assert by_name.status_code == 200
    assert [e["code"] for e in by_name.json()] == ["soon-1"]

    by_venue = client.get(f"{SEARCH_URL}?venue=CONVENTION", headers=user_headers)
    assert by_venue.status_code == 200
    assert [e["code"] for e in by_venue.json()] == ["later-1"]


def test_search_by_category_date_range_price_range_and_combined(client):
    admin_headers, user_headers = _get_admin_and_user_headers(client)
    _seed_sample_events(client, admin_headers)

    by_category = client.get(f"{SEARCH_URL}?category=Music", headers=user_headers)
    assert by_category.status_code == 200
    assert [e["code"] for e in by_category.json()] == ["soon-1", "regex-1"]

    by_date = client.get(
        f"{SEARCH_URL}?date_from=2027-08-01T00:00:00Z&date_to=2028-01-01T00:00:00Z",
        headers=user_headers,
    )
    assert by_date.status_code == 200
    assert [e["code"] for e in by_date.json()] == ["regex-1"]

    by_price = client.get(
        f"{SEARCH_URL}?min_price=250&max_price=600", headers=user_headers
    )
    assert by_price.status_code == 200
    assert [e["code"] for e in by_price.json()] == ["soon-1", "regex-1"]

    combined = client.get(
        f"{SEARCH_URL}?category=music&min_price=400&name=summer",
        headers=user_headers,
    )
    assert combined.status_code == 200
    assert [e["code"] for e in combined.json()] == ["soon-1"]


def test_search_treats_special_regex_characters_as_plain_text(client):
    admin_headers, user_headers = _get_admin_and_user_headers(client)
    _seed_sample_events(client, admin_headers)

    response = client.get(f"{SEARCH_URL}?name=.*", headers=user_headers)
    assert response.status_code == 200
    assert [e["code"] for e in response.json()] == ["regex-1"]


def test_search_min_greater_than_max_returns_422(client):
    _, user_headers = _get_admin_and_user_headers(client)

    bad_price = client.get(
        f"{SEARCH_URL}?min_price=500&max_price=100", headers=user_headers
    )
    assert bad_price.status_code == 422

    bad_dates = client.get(
        f"{SEARCH_URL}?date_from=2028-01-01T00:00:00Z&date_to=2027-01-01T00:00:00Z",
        headers=user_headers,
    )
    assert bad_dates.status_code == 422


def test_blank_name_search_returns_all_upcoming_events(client):
    admin_headers, user_headers = _get_admin_and_user_headers(client)
    _seed_sample_events(client, admin_headers)

    empty_name = client.get(f"{SEARCH_URL}?name=", headers=user_headers)
    assert empty_name.status_code == 200
    assert [e["code"] for e in empty_name.json()] == ["soon-1", "regex-1", "later-1"]

    spaces_name = client.get(f"{SEARCH_URL}?name=%20%20%20", headers=user_headers)
    assert spaces_name.status_code == 200
    assert [e["code"] for e in spaces_name.json()] == ["soon-1", "regex-1", "later-1"]
