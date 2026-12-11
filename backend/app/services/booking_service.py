from datetime import datetime, timezone

from pymongo import AsyncMongoClient

from app.repositories.booking_repository import (
    BookingRepository,
    DuplicateIdempotencyKeyError,
)
from app.repositories.event_repository import EventRepository


class EventNotFoundError(Exception):
    """Raised when the target event does not exist."""


class BookingNotFoundError(Exception):
    """Raised when the target booking does not exist."""


class BookingForbiddenError(Exception):
    """Raised when a user attempts to act on another user's booking."""


class BookingConflictError(Exception):
    """Raised when booking cannot proceed due to seats, past event, or idempotency mismatch."""


def _format_booking(doc: dict) -> dict:
    return {
        "id": str(doc["_id"]),
        "user_id": doc["user_id"],
        "event_id": doc["event_id"],
        "event_name": doc["event_name"],
        "tickets": doc["tickets"],
        "total_price": doc["total_price_paise"] / 100,
        "booking_time": doc["booking_time"],
        "status": doc["status"],
    }


def _to_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None or dt.utcoffset() is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _validate_idempotent_match(existing: dict, event_id: str, tickets: int) -> None:
    if existing["event_id"] != event_id or existing["tickets"] != tickets:
        raise BookingConflictError(
            "Idempotency-Key already used with different booking details"
        )


class BookingService:
    def __init__(
        self,
        mongo_client: AsyncMongoClient,
        event_repository: EventRepository,
        booking_repository: BookingRepository,
    ) -> None:
        self._mongo_client = mongo_client
        self._event_repo = event_repository
        self._booking_repo = booking_repository

    async def book_tickets(
        self,
        *,
        user_id: str,
        event_id: str,
        tickets: int,
        idempotency_key: str | None = None,
    ) -> dict:
        if idempotency_key is not None:
            existing = await self._booking_repo.find_by_idempotency_key(
                user_id, idempotency_key
            )
            if existing is not None:
                _validate_idempotent_match(existing, event_id, tickets)
                return _format_booking(existing)

        async def _txn(session):
            now = datetime.now(timezone.utc)
            if idempotency_key is not None:
                existing_in_txn = await self._booking_repo.find_by_idempotency_key(
                    user_id, idempotency_key, session=session
                )
                if existing_in_txn is not None:
                    _validate_idempotent_match(existing_in_txn, event_id, tickets)
                    return _format_booking(existing_in_txn)

            updated_event = await self._event_repo.decrement_seats_if_available(
                event_id, tickets, now, session=session
            )
            if updated_event is None:
                event = await self._event_repo.find_by_id(event_id, session=session)
                if event is None:
                    raise EventNotFoundError("Event not found")
                if _to_utc(event["starts_at"]) <= now:
                    raise BookingConflictError("Cannot book a past event")
                raise BookingConflictError("Not enough seats available")

            booking_doc = {
                "user_id": user_id,
                "event_id": event_id,
                "event_name": updated_event["name"],
                "tickets": tickets,
                "total_price_paise": updated_event["price_paise"] * tickets,
                "booking_time": now,
                "status": "confirmed",
            }
            if idempotency_key is not None:
                booking_doc["idempotency_key"] = idempotency_key

            created = await self._booking_repo.create_booking(
                booking_doc, session=session
            )
            return _format_booking(created)

        try:
            async with self._mongo_client.start_session() as session:
                return await session.with_transaction(_txn)
        except DuplicateIdempotencyKeyError as exc:
            assert idempotency_key is not None
            existing = await self._booking_repo.find_by_idempotency_key(
                user_id, idempotency_key
            )
            if existing is None:
                raise BookingConflictError("Duplicate idempotency key") from exc
            _validate_idempotent_match(existing, event_id, tickets)
            return _format_booking(existing)

    async def list_my_bookings(self, user_id: str) -> list[dict]:
        bookings = await self._booking_repo.find_by_user(user_id)
        events = await self._event_repo.find_by_ids(
            [b["event_id"] for b in bookings]
        )
        events_by_id = {str(e["_id"]): e for e in events}
        now = datetime.now(timezone.utc)

        results = []
        for booking in bookings:
            event = events_by_id.get(booking["event_id"])
            can_cancel = (
                booking["status"] == "confirmed"
                and event is not None
                and _to_utc(event["starts_at"]) > now
            )
            formatted = _format_booking(booking)
            formatted["venue"] = event["venue"] if event is not None else None
            formatted["starts_at"] = event["starts_at"] if event is not None else None
            formatted["can_cancel"] = can_cancel
            results.append(formatted)
        return results

    async def cancel_booking(
        self, *, user_id: str, booking_id: str, tickets: int | None = None
    ) -> dict:
        async def _txn(session):
            now = datetime.now(timezone.utc)
            booking = await self._booking_repo.find_by_id(booking_id, session=session)
            if booking is None:
                raise BookingNotFoundError("Booking not found")
            if booking["user_id"] != user_id:
                raise BookingForbiddenError("Not allowed to cancel this booking")
            if booking["status"] != "confirmed":
                raise BookingConflictError("Booking is already cancelled")

            event = await self._event_repo.find_by_id(
                booking["event_id"], session=session
            )
            if event is None or _to_utc(event["starts_at"]) <= now:
                raise BookingConflictError(
                    "Cannot cancel a booking after the event has started"
                )

            booked_tickets = booking["tickets"]
            cancel_count = booked_tickets if tickets is None else tickets
            if cancel_count > booked_tickets:
                raise BookingConflictError(
                    f"Cannot cancel {cancel_count} ticket(s); only {booked_tickets} booked"
                )

            if cancel_count == booked_tickets:
                updated_booking = await self._booking_repo.cancel_if_confirmed(
                    booking_id, session=session
                )
            else:
                remaining = booked_tickets - cancel_count
                unit_price_paise = booking["total_price_paise"] // booked_tickets
                new_total_paise = unit_price_paise * remaining
                updated_booking = await self._booking_repo.reduce_tickets_if_confirmed(
                    booking_id, cancel_count, new_total_paise, session=session
                )
                if updated_booking is not None:
                    await self._booking_repo.create_booking(
                        {
                            "user_id": booking["user_id"],
                            "event_id": booking["event_id"],
                            "event_name": booking["event_name"],
                            "tickets": cancel_count,
                            "total_price_paise": unit_price_paise * cancel_count,
                            "booking_time": now,
                            "status": "cancelled",
                        },
                        session=session,
                    )

            if updated_booking is None:
                raise BookingConflictError("Booking is already cancelled")

            await self._event_repo.add_seats(
                booking["event_id"], cancel_count, session=session
            )
            return _format_booking(updated_booking)

        async with self._mongo_client.start_session() as session:
            return await session.with_transaction(_txn)
