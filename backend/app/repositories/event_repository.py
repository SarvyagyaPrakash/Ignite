from datetime import datetime

from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import DuplicateKeyError


class DuplicateEventCodeError(Exception):
    """Raised when an event with the same code already exists."""


class EventRepository:
    def __init__(self, db: AsyncDatabase) -> None:
        self._collection = db["events"]

    async def find_by_code(self, code: str) -> dict | None:
        return await self._collection.find_one({"code": code.strip().lower()})

    async def create_event(self, event_data: dict) -> dict:
        try:
            result = await self._collection.insert_one(event_data)
        except DuplicateKeyError as exc:
            raise DuplicateEventCodeError(
                f"Event with code '{event_data['code']}' already exists"
            ) from exc
        return {**event_data, "_id": result.inserted_id}

    async def list_upcoming(self, now: datetime) -> list[dict]:
        cursor = self._collection.find({"starts_at": {"$gt": now}}).sort("starts_at", 1)
        return await cursor.to_list(length=None)

    async def search_upcoming(self, query: dict) -> list[dict]:
        cursor = self._collection.find(query).sort("starts_at", 1)
        return await cursor.to_list(length=None)
