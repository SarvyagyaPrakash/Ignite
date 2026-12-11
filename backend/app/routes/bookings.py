from fastapi import APIRouter, Body, Depends, HTTPException, Request, status

from app.repositories.booking_repository import BookingRepository
from app.repositories.event_repository import EventRepository
from app.schemas.booking import (
    BookingResponse,
    CancelBookingRequest,
    MyBookingResponse,
)
from app.security import require_user
from app.services.booking_service import (
    BookingConflictError,
    BookingForbiddenError,
    BookingNotFoundError,
    BookingService,
)

router = APIRouter(prefix="/api/bookings", tags=["bookings"])


def get_booking_service(request: Request) -> BookingService:
    return BookingService(
        mongo_client=request.app.state.mongo_client,
        event_repository=EventRepository(request.app.state.db),
        booking_repository=BookingRepository(request.app.state.db),
    )


@router.get("/me", response_model=list[MyBookingResponse])
async def list_my_bookings(
    current_user: dict = Depends(require_user),
    booking_service: BookingService = Depends(get_booking_service),
):
    return await booking_service.list_my_bookings(current_user["id"])


@router.post("/{booking_id}/cancel", response_model=BookingResponse)
async def cancel_booking(
    booking_id: str,
    payload: CancelBookingRequest | None = Body(default=None),
    current_user: dict = Depends(require_user),
    booking_service: BookingService = Depends(get_booking_service),
):
    try:
        return await booking_service.cancel_booking(
            user_id=current_user["id"],
            booking_id=booking_id,
            tickets=payload.tickets if payload is not None else None,
        )
    except BookingNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except BookingForbiddenError as exc:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=str(exc),
        ) from exc
    except BookingConflictError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
