from collections.abc import Awaitable, Callable
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.responses import JSONResponse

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
    application = FastAPI(lifespan=lifespan)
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
