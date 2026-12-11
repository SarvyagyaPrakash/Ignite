from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import DuplicateKeyError


class DuplicateEmailError(Exception):
    """Raised when attempting to create a user with an already-registered email."""


class UserRepository:
    def __init__(self, db: AsyncDatabase) -> None:
        self._collection = db["users"]

    async def find_by_email(self, email: str) -> dict | None:
        return await self._collection.find_one({"email": email.lower()})

    async def create_user(self, user_data: dict) -> dict:
        try:
            result = await self._collection.insert_one(user_data)
        except DuplicateKeyError as exc:
            raise DuplicateEmailError("Email already registered") from exc
        return {**user_data, "_id": result.inserted_id}
