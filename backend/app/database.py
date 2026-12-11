from collections.abc import Awaitable, Callable

import certifi
from fastapi import FastAPI, Request
from pymongo import AsyncMongoClient

from app.config import get_settings


def create_mongo_client() -> tuple[AsyncMongoClient, str]:
    settings = get_settings()
    options: dict = {"serverSelectionTimeoutMS": 3000}
    if "mongodb+srv" in settings.mongodb_uri or "tls=true" in settings.mongodb_uri.lower():
        options["tlsCAFile"] = certifi.where()
    client = AsyncMongoClient(settings.mongodb_uri, **options)
    return client, settings.database_name


async def connect_to_mongo(app: FastAPI) -> None:
    client, database_name = create_mongo_client()
    app.state.mongo_client = client
    app.state.db = client[database_name]
    await app.state.db["users"].create_index("email", unique=True)
    await app.state.db["events"].create_index("code", unique=True)
    await app.state.db["events"].create_index("starts_at")
    await app.state.db["bookings"].create_index("user_id")
    await app.state.db["bookings"].create_index(
        [("user_id", 1), ("idempotency_key", 1)],
        unique=True,
        partialFilterExpression={"idempotency_key": {"$type": "string"}},
    )


async def close_mongo_connection(app: FastAPI) -> None:
    client: AsyncMongoClient | None = getattr(app.state, "mongo_client", None)
    if client is not None:
        await client.close()


def get_database_checker(request: Request) -> Callable[[], Awaitable[bool]]:
    """Return an async callable that checks database connectivity."""
    db = request.app.state.db

    async def check() -> bool:
        try:
            await db.command("ping")
            return True
        except Exception:
            return False

    return check
