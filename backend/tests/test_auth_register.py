import asyncio

import pytest

from app.database import create_mongo_client

REGISTER_URL = "/api/auth/register"


async def _find_user_by_email(email: str) -> dict | None:
    client, db_name = create_mongo_client()
    try:
        return await client[db_name]["users"].find_one({"email": email.lower()})
    finally:
        await client.close()


def test_register_success_returns_201_with_user_fields_and_no_password(client):
    response = client.post(
        REGISTER_URL,
        json={
            "name": "Alice",
            "email": "alice@example.com",
            "password": "strongpassword123",
        },
    )

    assert response.status_code == 201
    data = response.json()
    assert isinstance(data["id"], str) and data["id"]
    assert data["name"] == "Alice"
    assert data["email"] == "alice@example.com"
    assert data["role"] == "user"
    assert "password" not in data
    assert "password_hash" not in data
    assert "hashed_password" not in data


def test_register_stores_password_as_argon2_hash(client):
    response = client.post(
        REGISTER_URL,
        json={
            "name": "Alice",
            "email": "alice@example.com",
            "password": "strongpassword123",
        },
    )

    assert response.status_code == 201
    user_doc = asyncio.run(_find_user_by_email("alice@example.com"))
    assert user_doc is not None
    assert "password" not in user_doc
    assert user_doc["password_hash"].startswith("$argon2")


def test_register_duplicate_email_any_case_returns_409(client):
    first = client.post(
        REGISTER_URL,
        json={
            "name": "Alice",
            "email": "alice@example.com",
            "password": "strongpassword123",
        },
    )
    assert first.status_code == 201

    duplicate = client.post(
        REGISTER_URL,
        json={
            "name": "Alice Two",
            "email": "ALICE@Example.COM",
            "password": "anotherpassword123",
        },
    )
    assert duplicate.status_code == 409


def test_register_invalid_email_returns_422(client):
    response = client.post(
        REGISTER_URL,
        json={
            "name": "Alice",
            "email": "not-an-email",
            "password": "strongpassword123",
        },
    )
    assert response.status_code == 422


@pytest.mark.parametrize("blank_name", ["", "   "])
def test_register_blank_name_returns_422(client, blank_name):
    response = client.post(
        REGISTER_URL,
        json={
            "name": blank_name,
            "email": "alice@example.com",
            "password": "strongpassword123",
        },
    )
    assert response.status_code == 422


def test_register_password_under_8_chars_returns_422(client):
    response = client.post(
        REGISTER_URL,
        json={
            "name": "Alice",
            "email": "alice@example.com",
            "password": "1234567",
        },
    )
    assert response.status_code == 422


def test_register_password_over_128_chars_returns_422(client):
    response = client.post(
        REGISTER_URL,
        json={
            "name": "Alice",
            "email": "alice@example.com",
            "password": "a" * 129,
        },
    )
    assert response.status_code == 422


def test_register_sending_role_field_returns_422(client):
    response = client.post(
        REGISTER_URL,
        json={
            "name": "Alice",
            "email": "alice@example.com",
            "password": "strongpassword123",
            "role": "admin",
        },
    )
    assert response.status_code == 422
