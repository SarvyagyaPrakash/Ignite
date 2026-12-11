from datetime import datetime

from bson import ObjectId
from pymongo import ReturnDocument
from pymongo.asynchronous.client_session import AsyncClientSession
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import DuplicateKeyError


class DuplicateEventCodeError(Exception):
    """Raised when an event with the same code already exists."""


class EventRepository:
    def __init__(self, db: AsyncDatabase) -> None:
        self._collection = db["events"]

    async def find_by_code(self, code: str) -> dict | None:
        return await self._collection.find_one({"code": code.strip().lower()})

    async def find_by_id(
        self, event_id: str, session: AsyncClientSession | None = None
    ) -> dict | None:
        if not ObjectId.is_valid(event_id):
            return None
        return await self._collection.find_one(
            {"_id": ObjectId(event_id)}, session=session
        )

    async def find_by_ids(self, event_ids: list[str]) -> list[dict]:
        object_ids = [ObjectId(eid) for eid in event_ids if ObjectId.is_valid(eid)]
        if not object_ids:
            return []
        cursor = self._collection.find({"_id": {"$in": object_ids}})
        return await cursor.to_list(length=None)

    async def add_seats(
        self,
        event_id: str,
        seats: int,
        session: AsyncClientSession | None = None,
    ) -> dict | None:
        if not ObjectId.is_valid(event_id):
            return None
        return await self._collection.find_one_and_update(
            {"_id": ObjectId(event_id)},
            {"$inc": {"seats_available": seats}},
            return_document=ReturnDocument.AFTER,
            session=session,
        )

    async def delete_by_id(
        self, event_id: str, session: AsyncClientSession | None = None
    ) -> bool:
        if not ObjectId.is_valid(event_id):
            return False
        result = await self._collection.delete_one(
            {"_id": ObjectId(event_id)}, session=session
        )
        return result.deleted_count > 0

    async def update_by_id(self, event_id: str, update_data: dict) -> dict | None:
        if not ObjectId.is_valid(event_id):
            return None
        try:
            return await self._collection.find_one_and_update(
                {"_id": ObjectId(event_id)},
                {"$set": update_data},
                return_document=ReturnDocument.AFTER,
            )
        except DuplicateKeyError as exc:
            raise DuplicateEventCodeError(
                f"Event with code '{update_data['code']}' already exists"
            ) from exc

    async def decrement_seats_if_available(
        self,
        event_id: str,
        tickets: int,
        now: datetime,
        session: AsyncClientSession | None = None,
    ) -> dict | None:
        if not ObjectId.is_valid(event_id):
            return None
        return await self._collection.find_one_and_update(
            {
                "_id": ObjectId(event_id),
                "starts_at": {"$gt": now},
                "seats_available": {"$gte": tickets},
            },
            {"$inc": {"seats_available": -tickets}},
            return_document=ReturnDocument.AFTER,
            session=session,
        )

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
