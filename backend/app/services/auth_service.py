from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

from app.repositories.user_repository import DuplicateEmailError, UserRepository
from app.schemas.auth import RegisterRequest
from app.security import create_access_token


class InvalidCredentialsError(Exception):
    """Raised when login email or password is incorrect."""


class AuthService:
    def __init__(self, user_repository: UserRepository) -> None:
        self._user_repo = user_repository
        self._password_hasher = PasswordHasher()

    async def register_user(self, name: str, email: str, password: str) -> dict:
        normalized_email = email.strip().lower()
        existing = await self._user_repo.find_by_email(normalized_email)
        if existing is not None:
            raise DuplicateEmailError("Email already registered")

        user_doc = {
            "name": name.strip(),
            "email": normalized_email,
            "password_hash": self._password_hasher.hash(password),
            "role": "user",
        }
        created = await self._user_repo.create_user(user_doc)
        return {
            "id": str(created["_id"]),
            "name": created["name"],
            "email": created["email"],
            "role": created["role"],
        }

    async def login_user(self, email: str, password: str) -> dict:
        normalized_email = email.strip().lower()
        user = await self._user_repo.find_by_email(normalized_email)
        if user is None:
            raise InvalidCredentialsError("Invalid email or password")

        try:
            self._password_hasher.verify(user["password_hash"], password)
        except VerifyMismatchError as exc:
            raise InvalidCredentialsError("Invalid email or password") from exc

        token = create_access_token(user_id=str(user["_id"]), role=user["role"])
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": {
                "id": str(user["_id"]),
                "name": user["name"],
                "email": user["email"],
                "role": user["role"],
            },
        }

    async def create_or_promote_admin(
        self, name: str, email: str, password: str
    ) -> dict:
        validated = RegisterRequest(name=name, email=email, password=password)
        normalized_email = str(validated.email).strip().lower()
        password_hash = self._password_hasher.hash(validated.password)

        existing = await self._user_repo.find_by_email(normalized_email)
        if existing is None:
            user = await self._user_repo.create_user(
                {
                    "name": validated.name,
                    "email": normalized_email,
                    "password_hash": password_hash,
                    "role": "admin",
                }
            )
        else:
            user = await self._user_repo.promote_to_admin(
                existing["_id"],
                name=validated.name,
                password_hash=password_hash,
            )

        return {
            "id": str(user["_id"]),
            "name": user["name"],
            "email": user["email"],
            "role": user["role"],
        }
