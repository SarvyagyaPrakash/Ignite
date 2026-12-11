import asyncio
from datetime import datetime, timedelta, timezone

import jwt
import pytest
from fastapi import Depends
from fastapi.testclient import TestClient

from app.config import get_settings
from app.database import create_mongo_client
from app.main import create_app
from app.repositories.user_repository import UserRepository
from app.security import create_access_token, require_admin, require_user
from app.services.auth_service import AuthService


@pytest.fixture
def test_routes_client():
    test_app = create_app()

    @test_app.get("/_test/user-only")
    async def user_only(current_user: dict = Depends(require_user)):
        return {"user": current_user}

    @test_app.get("/_test/admin-only")
    async def admin_only(current_admin: dict = Depends(require_admin)):
        return {"admin": current_admin}

    with TestClient(test_app, raise_server_exceptions=False) as client:
        yield client


def _register_and_login_user(client) -> tuple[dict, str]:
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
        json={
            "email": "alice@example.com",
            "password": "strongpassword123",
        },
    )
    assert login.status_code == 200
    data = login.json()
    return data["user"], data["access_token"]


async def _run_create_or_promote_admin(name: str, email: str, password: str) -> dict:
    client, db_name = create_mongo_client()
    try:
        service = AuthService(UserRepository(client[db_name]))
        return await service.create_or_promote_admin(name, email, password)
    finally:
        await client.close()


def test_require_user_and_admin_reject_missing_token_with_401(test_routes_client):
    assert test_routes_client.get("/_test/user-only").status_code == 401
    assert test_routes_client.get("/_test/admin-only").status_code == 401


def test_require_user_and_admin_reject_bad_token_with_401(test_routes_client):
    headers = {"Authorization": "Bearer not-a-valid-jwt"}
    assert test_routes_client.get("/_test/user-only", headers=headers).status_code == 401
    assert test_routes_client.get("/_test/admin-only", headers=headers).status_code == 401


def test_require_user_and_admin_reject_expired_token_with_401(test_routes_client):
    user, _ = _register_and_login_user(test_routes_client)
    settings = get_settings()
    expired_payload = {
        "sub": user["id"],
        "role": "user",
        "iat": datetime.now(timezone.utc) - timedelta(minutes=120),
        "exp": datetime.now(timezone.utc) - timedelta(minutes=60),
    }
    expired_token = jwt.encode(
        expired_payload, settings.jwt_secret, algorithm=settings.jwt_algorithm
    )
    headers = {"Authorization": f"Bearer {expired_token}"}

    assert test_routes_client.get("/_test/user-only", headers=headers).status_code == 401
    assert test_routes_client.get("/_test/admin-only", headers=headers).status_code == 401


def test_normal_user_allowed_on_user_route_and_forbidden_on_admin_route(test_routes_client):
    _, token = _register_and_login_user(test_routes_client)
    headers = {"Authorization": f"Bearer {token}"}

    assert test_routes_client.get("/_test/user-only", headers=headers).status_code == 200
    assert test_routes_client.get("/_test/admin-only", headers=headers).status_code == 403


def test_admin_route_reads_role_from_database_not_from_token(test_routes_client):
    user, _ = _register_and_login_user(test_routes_client)
    # Token claims role='admin', but database still has role='user'
    forged_role_token = create_access_token(user_id=user["id"], role="admin")
    headers = {"Authorization": f"Bearer {forged_role_token}"}

    response = test_routes_client.get("/_test/admin-only", headers=headers)
    assert response.status_code == 403


def test_admin_user_allowed_on_admin_route(test_routes_client):
    admin = asyncio.run(
        _run_create_or_promote_admin(
            "Admin User", "admin@example.com", "adminpassword123"
        )
    )
    login = test_routes_client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "adminpassword123"},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    response = test_routes_client.get("/_test/admin-only", headers=headers)
    assert response.status_code == 200
    assert response.json()["admin"]["id"] == admin["id"]
    assert response.json()["admin"]["role"] == "admin"


def test_create_or_promote_admin_promotes_existing_user(test_routes_client):
    user, _ = _register_and_login_user(test_routes_client)
    assert user["role"] == "user"

    promoted = asyncio.run(
        _run_create_or_promote_admin(
            "Alice", "alice@example.com", "newadminpass123"
        )
    )
    assert promoted["id"] == user["id"]
    assert promoted["role"] == "admin"
