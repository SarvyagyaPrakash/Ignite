from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.repositories.event_repository import DuplicateEventCodeError, EventRepository
from app.schemas.event import CreateEventRequest, EventResponse
from app.security import require_admin
from app.services.event_service import EventService

router = APIRouter(prefix="/api/events", tags=["events"])


def get_event_service(request: Request) -> EventService:
    return EventService(EventRepository(request.app.state.db))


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
