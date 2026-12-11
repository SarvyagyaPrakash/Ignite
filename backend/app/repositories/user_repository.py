from bson import ObjectId
from pymongo import ReturnDocument
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import DuplicateKeyError


class DuplicateEmailError(Exception):
    """Raised when attempting to create a user with an already-registered email."""


class UserRepository:
    def __init__(self, db: AsyncDatabase) -> None:
        self._collection = db["users"]

    async def find_by_email(self, email: str) -> dict | None:
        return await self._collection.find_one({"email": email.lower()})

    async def find_by_id(self, user_id: str) -> dict | None:
        if not ObjectId.is_valid(user_id):
            return None
        return await self._collection.find_one({"_id": ObjectId(user_id)})

    async def create_user(self, user_data: dict) -> dict:
        try:
            result = await self._collection.insert_one(user_data)
        except DuplicateKeyError as exc:
            raise DuplicateEmailError("Email already registered") from exc
        return {**user_data, "_id": result.inserted_id}

    async def promote_to_admin(
        self, user_id: ObjectId, name: str, password_hash: str
    ) -> dict | None:
        return await self._collection.find_one_and_update(
            {"_id": user_id},
            {"$set": {"name": name, "password_hash": password_hash, "role": "admin"}},
            return_document=ReturnDocument.AFTER,
        )
