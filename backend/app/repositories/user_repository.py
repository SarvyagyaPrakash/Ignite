class UserRepository:
    """Stub for user database operations."""

    async def find_by_email(self, email: str) -> dict | None:
        raise NotImplementedError("UserRepository.find_by_email is not implemented yet")

    async def create_user(self, user_data: dict) -> dict:
        raise NotImplementedError("UserRepository.create_user is not implemented yet")
