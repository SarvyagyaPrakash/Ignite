from pymongo.asynchronous.client_session import AsyncClientSession
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import DuplicateKeyError


class DuplicateIdempotencyKeyError(Exception):
    """Raised when a booking with the same (user_id, idempotency_key) already exists."""


class BookingRepository:
    def __init__(self, db: AsyncDatabase) -> None:
        self._collection = db["bookings"]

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
