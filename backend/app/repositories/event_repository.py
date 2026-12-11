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

    async def list_upcoming(self, now) -> list[dict]:
        raise NotImplementedError("EventRepository.list_upcoming is not implemented yet")

    async def search_upcoming(self, query: dict) -> list[dict]:
        raise NotImplementedError("EventRepository.search_upcoming is not implemented yet")
