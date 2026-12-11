def test_security_headers_present_on_responses(client):
    response = client.get("/api/health")
    assert response.headers.get("x-content-type-options") == "nosniff"
    assert response.headers.get("x-frame-options") == "DENY"
    assert response.headers.get("referrer-policy") == "no-referrer"


def test_cors_allows_configured_origin_and_blocks_unknown_origin(client):
    allowed = client.options(
        "/api/auth/login",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Authorization, Idempotency-Key",
        },
    )
    assert allowed.status_code == 200
    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:5173"
    allow_headers = (allowed.headers.get("access-control-allow-headers") or "").lower()
    assert "authorization" in allow_headers
    assert "idempotency-key" in allow_headers

    disallowed = client.options(
        "/api/auth/login",
        headers={
            "Origin": "https://evil.example.com",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert disallowed.headers.get("access-control-allow-origin") is None
