import asyncio
import getpass
import sys
from pathlib import Path

from argon2 import PasswordHasher

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.database import create_mongo_client
from app.schemas.auth import RegisterRequest


async def create_admin_user() -> None:
    name = input("Admin name: ")
    email = input("Admin email: ")
    password = getpass.getpass("Admin password (8-128 chars): ")

    validated = RegisterRequest(name=name, email=email, password=password)
    normalized_email = str(validated.email).strip().lower()

    client, db_name = create_mongo_client()
    try:
        users = client[db_name]["users"]
        await users.create_index("email", unique=True)
        existing = await users.find_one({"email": normalized_email})
        if existing is not None:
            print(f"Error: user with email '{normalized_email}' already exists.")
            return

        password_hash = PasswordHasher().hash(validated.password)
        result = await users.insert_one(
            {
                "name": validated.name,
                "email": normalized_email,
                "password_hash": password_hash,
                "role": "admin",
            }
        )
        print(f"Admin user created with id={result.inserted_id} ({normalized_email}).")
    finally:
        await client.close()


if __name__ == "__main__":
    asyncio.run(create_admin_user())
