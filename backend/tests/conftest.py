import asyncio
import os

import pytest
from fastapi.testclient import TestClient

from app.database import create_mongo_client
from app.main import app
from app.rate_limit import reset_login_limiter


def _ensure_test_database_name(db_name: str) -> None:
    if not db_name.endswith("_test"):
        raise RuntimeError(
            f"Refusing to delete data from '{db_name}': database name must end in '_test'."
        )


async def _clear_test_database() -> None:
    client, db_name = create_mongo_client()
    try:
        _ensure_test_database_name(db_name)
        db = client[db_name]
        for collection_name in await db.list_collection_names():
            if not collection_name.startswith("system."):
                await db[collection_name].delete_many({})
    finally:
        await client.close()


@pytest.fixture(autouse=True)
def reset_test_database(monkeypatch):
    monkeypatch.setenv("DATABASE_NAME", "ticket_booking_test")
    _ensure_test_database_name(os.environ["DATABASE_NAME"])
    reset_login_limiter()
    asyncio.run(_clear_test_database())


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client
