import asyncio
import getpass
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.database import create_mongo_client
from app.repositories.user_repository import UserRepository
from app.services.auth_service import AuthService


async def create_admin_user() -> None:
    name = input("Admin name: ")
    email = input("Admin email: ")
    password = getpass.getpass("Admin password (8-128 chars): ")

    client, db_name = create_mongo_client()
    try:
        db = client[db_name]
        await db["users"].create_index("email", unique=True)
        service = AuthService(UserRepository(db))
        admin = await service.create_or_promote_admin(name, email, password)
        print(f"Admin ready with id={admin['id']} ({admin['email']}).")
    finally:
        await client.close()


if __name__ == "__main__":
    asyncio.run(create_admin_user())
