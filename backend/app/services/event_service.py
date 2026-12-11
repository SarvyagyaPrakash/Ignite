import re
from datetime import datetime, timezone
from decimal import Decimal

from pymongo import AsyncMongoClient

from app.repositories.booking_repository import BookingRepository
from app.repositories.event_repository import DuplicateEventCodeError, EventRepository
from app.schemas.event import CreateEventRequest, UpdateEventRequest


class EventNotFoundError(Exception):
    """Raised when the target event does not exist."""


class EventHasConfirmedBookingsError(Exception):
    """Raised when attempting to delete an event that has confirmed bookings."""


def _format_event(doc: dict) -> dict:
    return {
        "id": str(doc["_id"]),
        "code": doc["code"],
        "name": doc["name"],
        "venue": doc["venue"],
        "category": doc["category"],
        "starts_at": doc["starts_at"],
        "ticket_price": doc["price_paise"] / 100,
        "seats_available": doc["seats_available"],
    }


def _to_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None or dt.utcoffset() is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


class EventService:
    def __init__(
        self,
        event_repository: EventRepository,
        booking_repository: BookingRepository | None = None,
        mongo_client: AsyncMongoClient | None = None,
    ) -> None:
        self._event_repo = event_repository
        self._booking_repo = booking_repository
        self._mongo_client = mongo_client

    async def create_event(self, payload: CreateEventRequest) -> dict:
        existing = await self._event_repo.find_by_code(payload.code)
        if existing is not None:
            raise DuplicateEventCodeError(
                f"Event with code '{payload.code}' already exists"
            )

        price_paise = int((payload.ticket_price * 100).to_integral_value())
        event_doc = {
            "code": payload.code,
            "name": payload.name,
            "venue": payload.venue,
            "category": payload.category,
            "starts_at": payload.starts_at,
            "price_paise": price_paise,
            "seats_available": payload.seats_available,
        }
        created = await self._event_repo.create_event(event_doc)
        return _format_event(created)

    async def list_upcoming_events(self) -> list[dict]:
        now = datetime.now(timezone.utc)
        docs = await self._event_repo.list_upcoming(now)
        return [_format_event(doc) for doc in docs]

    async def search_events(
        self,
        *,
        name: str | None = None,
        venue: str | None = None,
        category: str | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        min_price: Decimal | None = None,
        max_price: Decimal | None = None,
    ) -> list[dict]:
        if min_price is not None and max_price is not None and min_price > max_price:
            raise ValueError("min_price cannot be greater than max_price")

        utc_from = _to_utc(date_from) if date_from is not None else None
        utc_to = _to_utc(date_to) if date_to is not None else None
        if utc_from is not None and utc_to is not None and utc_from > utc_to:
            raise ValueError("date_from cannot be greater than date_to")

        starts_at_filter: dict = {"$gt": datetime.now(timezone.utc)}
        if utc_from is not None:
            starts_at_filter["$gte"] = utc_from
        if utc_to is not None:
            starts_at_filter["$lte"] = utc_to

        query: dict = {"starts_at": starts_at_filter}
        if name is not None and name.strip():
            query["name"] = {"$regex": re.escape(name.strip()), "$options": "i"}
        if venue is not None and venue.strip():
            query["venue"] = {"$regex": re.escape(venue.strip()), "$options": "i"}
        if category is not None and category.strip():
            query["category"] = category.strip().lower()

        if min_price is not None or max_price is not None:
            price_filter: dict = {}
            if min_price is not None:
                price_filter["$gte"] = int((min_price * 100).to_integral_value())
            if max_price is not None:
                price_filter["$lte"] = int((max_price * 100).to_integral_value())
            query["price_paise"] = price_filter

        docs = await self._event_repo.search_upcoming(query)
        return [_format_event(doc) for doc in docs]

    async def add_seats(self, event_id: str, seats: int) -> dict:
        updated = await self._event_repo.add_seats(event_id, seats)
        if updated is None:
            raise EventNotFoundError("Event not found")
        return _format_event(updated)

    async def update_event(self, event_id: str, payload: UpdateEventRequest) -> dict:
        existing = await self._event_repo.find_by_id(event_id)
        if existing is None:
            raise EventNotFoundError("Event not found")

        code_owner = await self._event_repo.find_by_code(payload.code)
        if code_owner is not None and str(code_owner["_id"]) != event_id:
            raise DuplicateEventCodeError(
                f"Event with code '{payload.code}' already exists"
            )

        update_data = {
            "code": payload.code,
            "name": payload.name,
            "venue": payload.venue,
            "category": payload.category,
            "starts_at": payload.starts_at,
            "price_paise": int((payload.ticket_price * 100).to_integral_value()),
        }
        updated = await self._event_repo.update_by_id(event_id, update_data)
        if updated is None:
            raise EventNotFoundError("Event not found")
        return _format_event(updated)

    async def delete_event(self, event_id: str) -> None:
        assert self._mongo_client is not None and self._booking_repo is not None

        async def _txn(session):
            event = await self._event_repo.find_by_id(event_id, session=session)
            if event is None:
                raise EventNotFoundError("Event not found")
            if await self._booking_repo.has_confirmed_for_event(
                event_id, session=session
            ):
                raise EventHasConfirmedBookingsError(
                    "Cannot delete event with confirmed bookings"
                )
            await self._event_repo.delete_by_id(event_id, session=session)

        async with self._mongo_client.start_session() as session:
            await session.with_transaction(_txn)
