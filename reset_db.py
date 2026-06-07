import asyncio
from backend.database import engine, Base
from backend.models import User, Profile, Server, Category, Channel, Role, ServerMember, PermissionOverride, Invite, Message, Friendship, ChannelMember

async def reset_db():
    print("Dropping all tables...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    print("Creating all tables...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("Done!")

if __name__ == "__main__":
    asyncio.run(reset_db())
