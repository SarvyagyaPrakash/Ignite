from datetime import datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response, status

from app.repositories.booking_repository import BookingRepository
from app.repositories.event_repository import DuplicateEventCodeError, EventRepository
from app.schemas.booking import BookTicketsRequest, BookingResponse
from app.schemas.event import (
    AddSeatsRequest,
    CreateEventRequest,
    EventResponse,
    UpdateEventRequest,
)
from app.security import require_admin, require_user
from app.services.booking_service import (
    BookingConflictError,
    BookingService,
    EventNotFoundError as BookingEventNotFoundError,
)
from app.services.event_service import (
    EventHasConfirmedBookingsError,
    EventNotFoundError,
    EventService,
)

router = APIRouter(prefix="/api/events", tags=["events"])


def get_event_service(request: Request) -> EventService:
    return EventService(
        event_repository=EventRepository(request.app.state.db),
        booking_repository=BookingRepository(request.app.state.db),
        mongo_client=request.app.state.mongo_client,
    )


def get_booking_service(request: Request) -> BookingService:
    return BookingService(
        mongo_client=request.app.state.mongo_client,
        event_repository=EventRepository(request.app.state.db),
        booking_repository=BookingRepository(request.app.state.db),
    )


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


@router.put("/{event_id}", response_model=EventResponse)
async def update_event(
    event_id: str,
    payload: UpdateEventRequest,
    _: dict = Depends(require_admin),
    event_service: EventService = Depends(get_event_service),
):
    try:
        return await event_service.update_event(event_id, payload)
    except EventNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except DuplicateEventCodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc


@router.post("/{event_id}/add-seats", response_model=EventResponse)
async def add_seats(
    event_id: str,
    payload: AddSeatsRequest,
    _: dict = Depends(require_admin),
    event_service: EventService = Depends(get_event_service),
):
    try:
        return await event_service.add_seats(event_id, payload.seats)
    except EventNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_event(
    event_id: str,
    _: dict = Depends(require_admin),
    event_service: EventService = Depends(get_event_service),
):
    try:
        await event_service.delete_event(event_id)
    except EventNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except EventHasConfirmedBookingsError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{event_id}/book",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
)
async def book_event(
    event_id: str,
    payload: BookTicketsRequest,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    current_user: dict = Depends(require_user),
    booking_service: BookingService = Depends(get_booking_service),
):
    try:
        return await booking_service.book_tickets(
            user_id=current_user["id"],
            event_id=event_id,
            tickets=payload.tickets,
            idempotency_key=idempotency_key,
        )
    except BookingEventNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except BookingConflictError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
