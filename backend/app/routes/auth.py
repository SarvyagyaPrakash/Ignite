from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.rate_limit import login_rate_limiter
from app.repositories.user_repository import DuplicateEmailError, UserRepository
from app.schemas.auth import LoginRequest, LoginResponse, RegisterRequest, UserResponse
from app.services.auth_service import AuthService, InvalidCredentialsError

router = APIRouter(prefix="/api/auth", tags=["auth"])


def get_auth_service(request: Request) -> AuthService:
    user_repo = UserRepository(request.app.state.db)
    return AuthService(user_repo)


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(
    payload: RegisterRequest,
    auth_service: AuthService = Depends(get_auth_service),
):
    try:
        return await auth_service.register_user(
            name=payload.name,
            email=str(payload.email),
            password=payload.password,
        )
    except DuplicateEmailError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc


@router.post("/login", response_model=LoginResponse)
async def login(
    payload: LoginRequest,
    request: Request,
    auth_service: AuthService = Depends(get_auth_service),
):
    client_ip = request.client.host if request.client else "unknown"
    normalized_email = str(payload.email).strip().lower()

    if login_rate_limiter.is_blocked(normalized_email, client_ip):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed login attempts. Try again later.",
        )

    try:
        result = await auth_service.login_user(
            email=normalized_email,
            password=payload.password,
        )
    except InvalidCredentialsError as exc:
        login_rate_limiter.record_failure(normalized_email, client_ip)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        ) from exc

    login_rate_limiter.reset_on_success(normalized_email, client_ip)
    return result
