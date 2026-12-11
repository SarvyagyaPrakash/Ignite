from collections.abc import Awaitable, Callable
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.database import close_mongo_connection, connect_to_mongo, get_database_checker
from app.routes.auth import router as auth_router
from app.routes.bookings import router as bookings_router
from app.routes.events import router as events_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_to_mongo(app)
    try:
        yield
    finally:
        await close_mongo_connection(app)


def create_app() -> FastAPI:
    settings = get_settings()
    application = FastAPI(lifespan=lifespan)

    application.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.frontend_origin],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["Authorization", "Content-Type", "Idempotency-Key"],
    )

    @application.middleware("http")
    async def add_security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        return response

    application.include_router(auth_router)
    application.include_router(events_router)
    application.include_router(bookings_router)

    @application.get("/api/health")
    async def health_check(
        check_db: Callable[[], Awaitable[bool]] = Depends(get_database_checker),
    ):
        is_connected = await check_db()
        if not is_connected:
            return JSONResponse(
                status_code=503,
                content={"status": "error", "database": "disconnected"},
            )
        return {"status": "ok", "database": "connected"}

    return application


app = create_app()
