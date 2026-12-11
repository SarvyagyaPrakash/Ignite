from argon2 import PasswordHasher

from app.repositories.user_repository import DuplicateEmailError, UserRepository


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
        raise NotImplementedError("AuthService.login_user is not implemented yet")
