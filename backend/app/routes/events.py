from datetime import datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from app.repositories.event_repository import DuplicateEventCodeError, EventRepository
from app.schemas.event import CreateEventRequest, EventResponse
from app.security import require_admin, require_user
from app.services.event_service import EventService

router = APIRouter(prefix="/api/events", tags=["events"])


def get_event_service(request: Request) -> EventService:
    return EventService(EventRepository(request.app.state.db))


@router.get("", response_model=list[EventResponse])
async def list_events(
    _: dict = Depends(require_user),
    event_service: EventService = Depends(get_event_service),
):
    return await event_service.list_upcoming_events()


@router.get("/search", response_model=list[EventResponse])
async def search_events(
    name: str | None = None,
    venue: str | None = None,
    category: str | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    min_price: Decimal | None = Query(default=None, ge=0),
    max_price: Decimal | None = Query(default=None, ge=0),
    _: dict = Depends(require_user),
    event_service: EventService = Depends(get_event_service),
):
    try:
        return await event_service.search_events(
            name=name,
            venue=venue,
            category=category,
            date_from=date_from,
            date_to=date_to,
            min_price=min_price,
            max_price=max_price,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
async def create_event(
    payload: CreateEventRequest,
    _: dict = Depends(require_admin),
    event_service: EventService = Depends(get_event_service),
):
    try:
        return await event_service.create_event(payload)
    except DuplicateEventCodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
