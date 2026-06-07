import asyncio
from backend.database import engine
from sqlalchemy import text

async def drop():
    async with engine.begin() as conn:
        await conn.execute(text('DROP SCHEMA public CASCADE;'))
        await conn.execute(text('CREATE SCHEMA public;'))

if __name__ == "__main__":
    asyncio.run(drop())
