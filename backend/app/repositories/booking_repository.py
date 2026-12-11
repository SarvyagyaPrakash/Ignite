from bson import ObjectId
from pymongo import ReturnDocument
from pymongo.asynchronous.client_session import AsyncClientSession
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import DuplicateKeyError


class DuplicateIdempotencyKeyError(Exception):
    """Raised when a booking with the same (user_id, idempotency_key) already exists."""


class BookingRepository:
    def __init__(self, db: AsyncDatabase) -> None:
        self._collection = db["bookings"]

    async def find_by_id(
        self, booking_id: str, session: AsyncClientSession | None = None
    ) -> dict | None:
        if not ObjectId.is_valid(booking_id):
            return None
        return await self._collection.find_one(
            {"_id": ObjectId(booking_id)}, session=session
        )

    async def find_by_user(self, user_id: str) -> list[dict]:
        cursor = self._collection.find({"user_id": user_id}).sort("booking_time", -1)
        return await cursor.to_list(length=None)

    async def has_confirmed_for_event(
        self, event_id: str, session: AsyncClientSession | None = None
    ) -> bool:
        doc = await self._collection.find_one(
            {"event_id": event_id, "status": "confirmed"}, session=session
        )
        return doc is not None

    async def find_by_idempotency_key(
        self,
        user_id: str,
        idempotency_key: str,
        session: AsyncClientSession | None = None,
    ) -> dict | None:
        return await self._collection.find_one(
            {"user_id": user_id, "idempotency_key": idempotency_key},
            session=session,
        )

    async def create_booking(
        self, booking_data: dict, session: AsyncClientSession | None = None
    ) -> dict:
        try:
            result = await self._collection.insert_one(booking_data, session=session)
        except DuplicateKeyError as exc:
            raise DuplicateIdempotencyKeyError(
                "Duplicate idempotency key for user"
            ) from exc
        return {**booking_data, "_id": result.inserted_id}

    async def cancel_if_confirmed(
        self, booking_id: str, session: AsyncClientSession | None = None
    ) -> dict | None:
        if not ObjectId.is_valid(booking_id):
            return None
        return await self._collection.find_one_and_update(
            {"_id": ObjectId(booking_id), "status": "confirmed"},
            {"$set": {"status": "cancelled"}},
            return_document=ReturnDocument.AFTER,
            session=session,
        )

    async def reduce_tickets_if_confirmed(
        self,
        booking_id: str,
        cancel_tickets: int,
        new_total_price_paise: int,
        session: AsyncClientSession | None = None,
    ) -> dict | None:
        if not ObjectId.is_valid(booking_id):
            return None
        return await self._collection.find_one_and_update(
            {
                "_id": ObjectId(booking_id),
                "status": "confirmed",
                "tickets": {"$gt": cancel_tickets},
            },
            {
                "$inc": {"tickets": -cancel_tickets},
                "$set": {"total_price_paise": new_total_price_paise},
            },
            return_document=ReturnDocument.AFTER,
            session=session,
        )
