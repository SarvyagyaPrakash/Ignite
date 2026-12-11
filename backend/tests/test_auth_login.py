REGISTER_URL = "/api/auth/register"
LOGIN_URL = "/api/auth/login"


def _register_alice(client) -> dict:
    response = client.post(
        REGISTER_URL,
        json={
            "name": "Alice",
            "email": "alice@example.com",
            "password": "strongpassword123",
        },
    )
    assert response.status_code == 201
    return response.json()


def test_login_success_returns_token_and_user(client):
    registered = _register_alice(client)

    response = client.post(
        LOGIN_URL,
        json={
            "email": "alice@example.com",
            "password": "strongpassword123",
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert isinstance(data["access_token"], str) and data["access_token"]
    assert data["token_type"] == "bearer"
    assert data["user"] == {
        "id": registered["id"],
        "name": "Alice",
        "email": "alice@example.com",
        "role": "user",
    }


def test_login_wrong_password_and_unknown_email_give_same_401_message(client):
    _register_alice(client)

    wrong_password = client.post(
        LOGIN_URL,
        json={
            "email": "alice@example.com",
            "password": "wrongpassword123",
        },
    )
    unknown_email = client.post(
        LOGIN_URL,
        json={
            "email": "nobody@example.com",
            "password": "wrongpassword123",
        },
    )

    assert wrong_password.status_code == 401
    assert unknown_email.status_code == 401
    assert wrong_password.json() == unknown_email.json()


def test_login_rate_limits_after_5_failed_attempts_for_same_email_and_ip(client):
    _register_alice(client)

    for _ in range(5):
        failed = client.post(
            LOGIN_URL,
            json={
                "email": "alice@example.com",
                "password": "wrongpassword123",
            },
        )
        assert failed.status_code == 401

    blocked = client.post(
        LOGIN_URL,
        json={
            "email": "alice@example.com",
            "password": "wrongpassword123",
        },
    )
    assert blocked.status_code == 429
