from app.repositories.event_repository import DuplicateEventCodeError, EventRepository
from app.schemas.event import CreateEventRequest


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


class EventService:
    def __init__(self, event_repository: EventRepository) -> None:
        self._event_repo = event_repository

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
        raise NotImplementedError(
            "EventService.list_upcoming_events is not implemented yet"
        )

    async def search_events(self, **filters) -> list[dict]:
        raise NotImplementedError("EventService.search_events is not implemented yet")
