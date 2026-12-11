import asyncio
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.database import create_mongo_client


def build_demo_events(now: datetime) -> list[dict]:
    return [
        {
            "code": "music-101",
            "name": "Midnight Jazz & Blues",
            "venue": "Blue Note Lounge, Bengaluru",
            "category": "music",
            "starts_at": now + timedelta(days=5, hours=3),
            "price_paise": 79900,
            "seats_available": 60,
        },
        {
            "code": "tech-202",
            "name": "FastAPI & AI Builders Summit",
            "venue": "Tech Park Auditorium, Hyderabad",
            "category": "tech",
            "starts_at": now + timedelta(days=9, hours=1),
            "price_paise": 149900,
            "seats_available": 120,
        },
        {
            "code": "comedy-303",
            "name": "Stand-Up Roast Night",
            "venue": "Canvas Laugh Club, Mumbai",
            "category": "comedy",
            "starts_at": now + timedelta(days=3, hours=5),
            "price_paise": 49900,
            "seats_available": 45,
        },
        {
            "code": "sports-404",
            "name": "City Premier Futsal Cup",
            "venue": "Indiranagar Turf Arena",
            "category": "sports",
            "starts_at": now + timedelta(days=14, hours=2),
            "price_paise": 35000,
            "seats_available": 80,
        },
        {
            "code": "art-505",
            "name": "Modern Pottery & Clay Workshop",
            "venue": "Studio Terracotta, Pune",
            "category": "workshop",
            "starts_at": now + timedelta(days=7, hours=4),
            "price_paise": 115000,
            "seats_available": 18,
        },
        {
            "code": "theater-606",
            "name": "The Glass Menagerie Live",
            "venue": "Prithvi Theatre, Mumbai",
            "category": "theater",
            "starts_at": now + timedelta(days=18, hours=6),
            "price_paise": 65000,
            "seats_available": 50,
        },
        {
            "code": "food-707",
            "name": "Artisan Coffee & Roasters Tasting",
            "venue": "Third Wave Roastery, Delhi",
            "category": "food",
            "starts_at": now + timedelta(days=11, hours=2),
            "price_paise": 45000,
            "seats_available": 25,
        },
        {
            "code": "gaming-808",
            "name": "Indie Game Expo & LAN Night",
            "venue": "Koramangala Arena, Bengaluru",
            "category": "gaming",
            "starts_at": now + timedelta(days=24, hours=5),
            "price_paise": 29900,
            "seats_available": 100,
        },
    ]


async def seed_events() -> tuple[int, int]:
    client, db_name = create_mongo_client()
    inserted = 0
    skipped = 0
    try:
        events = client[db_name]["events"]
        await events.create_index("code", unique=True)
        await events.create_index("starts_at")

        now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
        for event in build_demo_events(now):
            result = await events.update_one(
                {"code": event["code"]},
                {"$setOnInsert": event},
                upsert=True,
            )
            if result.upserted_id is not None:
                inserted += 1
            else:
                skipped += 1
    finally:
        await client.close()
    return inserted, skipped


if __name__ == "__main__":
    added, existing = asyncio.run(seed_events())
    print(f"Seeded events: {added} added, {existing} already existed.")
