from datetime import datetime

from pydantic import BaseModel, Field, StrictInt


class BookTicketsRequest(BaseModel):
    tickets: StrictInt = Field(ge=1, le=1_000_000)


class CancelBookingRequest(BaseModel):
    tickets: StrictInt = Field(ge=1, le=1_000_000)


class BookingResponse(BaseModel):
    id: str
    user_id: str
    event_id: str
    event_name: str
    tickets: int
    total_price: float
    booking_time: datetime
    status: str


class MyBookingResponse(BookingResponse):
    venue: str | None = None
    starts_at: datetime | None = None
    can_cancel: bool
