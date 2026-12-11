from datetime import datetime, timezone
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator


class CreateEventRequest(BaseModel):
    code: str
    name: str
    venue: str
    category: str
    starts_at: datetime
    ticket_price: Decimal
    seats_available: StrictInt = Field(ge=0)

    @field_validator("code")
    @classmethod
    def validate_code(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Event code must not be blank")
        return stripped.lower()

    @field_validator("name", "venue")
    @classmethod
    def validate_non_blank(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Field must not be blank")
        return stripped

    @field_validator("category")
    @classmethod
    def validate_category(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Category must not be blank")
        return stripped.lower()

    @field_validator("starts_at")
    @classmethod
    def validate_starts_at_has_timezone(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("starts_at must include a timezone")
        return value.astimezone(timezone.utc)

    @field_validator("ticket_price")
    @classmethod
    def validate_ticket_price(cls, value: Decimal) -> Decimal:
        if value < 0:
            raise ValueError("ticket_price must be non-negative")
        if value.as_tuple().exponent < -2:
            raise ValueError("ticket_price must have at most 2 decimal places")
        return value


class EventResponse(BaseModel):
    id: str
    code: str
    name: str
    venue: str
    category: str
    starts_at: datetime
    ticket_price: float
    seats_available: int


class AddSeatsRequest(BaseModel):
    seats: StrictInt = Field(ge=1, le=1_000_000)


class UpdateEventRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str
    name: str
    venue: str
    category: str
    starts_at: datetime
    ticket_price: Decimal

    @field_validator("code")
    @classmethod
    def validate_code(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Event code must not be blank")
        return stripped.lower()

    @field_validator("name", "venue")
    @classmethod
    def validate_non_blank(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Field must not be blank")
        return stripped

    @field_validator("category")
    @classmethod
    def validate_category(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Category must not be blank")
        return stripped.lower()

    @field_validator("starts_at")
    @classmethod
    def validate_starts_at_has_timezone(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("starts_at must include a timezone")
        return value.astimezone(timezone.utc)

    @field_validator("ticket_price")
    @classmethod
    def validate_ticket_price(cls, value: Decimal) -> Decimal:
        if value < 0:
            raise ValueError("ticket_price must be non-negative")
        if value.as_tuple().exponent < -2:
            raise ValueError("ticket_price must have at most 2 decimal places")
        return value
