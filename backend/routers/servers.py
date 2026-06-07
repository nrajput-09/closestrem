from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload
from backend.database import get_db
from backend import models, schemas
import uuid
import string
import random
from jose import jwt, JWTError

router = APIRouter(prefix="/servers", tags=["Servers"])
SECRET_KEY = "my_super_secret_jwt_key"
ALGORITHM = "HS256"

async def get_current_user(token: str, db: AsyncSession):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise HTTPException(status_code=401)
        query = select(models.User).where(models.User.username == username)
        result = await db.execute(query)
        user = result.scalars().first()
        if user is None:
            raise HTTPException(status_code=401)
        return user
    except JWTError:
        raise HTTPException(status_code=401)

@router.post("/", response_model=schemas.ServerResponse)
async def create_server(server: schemas.ServerCreate, token: str, db: AsyncSession = Depends(get_db)):
    """
    Creates a new server.
    Initializes the @everyone role, the Owner role, default categories, and channels.
    """
    user = await get_current_user(token, db)
    
    # 1. Create Server
    new_server = models.Server(name=server.name, owner_id=user.id, icon_url=server.icon_url)
    db.add(new_server)
    await db.commit()
    await db.refresh(new_server)

    # 2. Create Roles
    # @everyone role (basic permissions)
    everyone_perms = models.Permissions.VIEW_CHANNEL | models.Permissions.SEND_MESSAGES | models.Permissions.CONNECT_VOICE
    everyone_role = models.Role(server_id=new_server.id, name="@everyone", permissions=everyone_perms, is_default=True)
    db.add(everyone_role)
    
    # Owner role (Admin)
    admin_perms = models.Permissions.ADMINISTRATOR
    owner_role = models.Role(server_id=new_server.id, name="Owner", permissions=admin_perms, color="#ed4245")
    db.add(owner_role)
    await db.commit()
    await db.refresh(owner_role)

    # 3. Create Server Member (Owner)
    member = models.ServerMember(server_id=new_server.id, user_id=user.id, role_ids=str(owner_role.id))
    db.add(member)

    # 4. Create Default Categories
    text_category = models.Category(server_id=new_server.id, name="Text Channels", position=0)
    voice_category = models.Category(server_id=new_server.id, name="Voice Channels", position=1)
    db.add_all([text_category, voice_category])
    await db.commit()
    await db.refresh(text_category)
    await db.refresh(voice_category)

    # 5. Create Default Channels
    general_channel = models.Channel(name="general", server_id=new_server.id, category_id=text_category.id, channel_type="text")
    voice_channel = models.Channel(name="General Voice", server_id=new_server.id, category_id=voice_category.id, channel_type="voice")
    db.add_all([general_channel, voice_channel])
    await db.commit()

    # Fetch full server object
    query = select(models.Server).options(
        selectinload(models.Server.channels),
        selectinload(models.Server.categories),
        selectinload(models.Server.roles),
        selectinload(models.Server.members).selectinload(models.ServerMember.user).selectinload(models.User.profile)
    ).where(models.Server.id == new_server.id)
    
    result = await db.execute(query)
    return result.scalars().first()

@router.get("/", response_model=list[schemas.ServerResponse])
async def list_servers(token: str, db: AsyncSession = Depends(get_db)):
    """
    List all servers the user is a member of.
    """
    user = await get_current_user(token, db)
    
    # Get all server IDs the user is a member of
    member_query = select(models.ServerMember.server_id).where(models.ServerMember.user_id == user.id)
    member_result = await db.execute(member_query)
    server_ids = member_result.scalars().all()

    query = select(models.Server).options(
        selectinload(models.Server.channels),
        selectinload(models.Server.categories),
        selectinload(models.Server.roles),
        selectinload(models.Server.members).selectinload(models.ServerMember.user).selectinload(models.User.profile)
    ).where(models.Server.id.in_(server_ids))
    
    result = await db.execute(query)
    return result.scalars().all()

@router.post("/{server_id}/invites", response_model=schemas.InviteResponse)
async def create_invite(server_id: int, invite_data: schemas.InviteCreate, token: str, db: AsyncSession = Depends(get_db)):
    """
    Create a new invite code for a server.
    """
    user = await get_current_user(token, db)
    
    # Generate random 6-character code
    code = ''.join(random.choices(string.ascii_letters + string.digits, k=6))
    
    new_invite = models.Invite(
        code=code,
        server_id=server_id,
        inviter_id=user.id,
        max_uses=invite_data.max_uses
    )
    db.add(new_invite)
    await db.commit()
    await db.refresh(new_invite)
    return new_invite

@router.post("/join/{code}", response_model=schemas.ServerResponse)
async def join_server(code: str, token: str, db: AsyncSession = Depends(get_db)):
    """
    Join a server using an invite code.
    """
    user = await get_current_user(token, db)
    
    # Find invite
    invite_query = select(models.Invite).where(models.Invite.code == code)
    result = await db.execute(invite_query)
    invite = result.scalars().first()
    
    if not invite:
        raise HTTPException(status_code=404, detail="Invalid invite code")
        
    if invite.max_uses > 0 and invite.uses >= invite.max_uses:
        raise HTTPException(status_code=400, detail="Invite has expired")

    # Check if already a member
    member_query = select(models.ServerMember).where(
        (models.ServerMember.server_id == invite.server_id) & 
        (models.ServerMember.user_id == user.id)
    )
    member_res = await db.execute(member_query)
    if member_res.scalars().first():
        raise HTTPException(status_code=400, detail="Already a member of this server")

    # Add member
    new_member = models.ServerMember(server_id=invite.server_id, user_id=user.id)
    db.add(new_member)
    
    # Increment uses
    invite.uses += 1
    await db.commit()

    # Return server details
    server_query = select(models.Server).options(
        selectinload(models.Server.channels),
        selectinload(models.Server.categories),
        selectinload(models.Server.roles),
        selectinload(models.Server.members).selectinload(models.ServerMember.user).selectinload(models.User.profile)
    ).where(models.Server.id == invite.server_id)
    
    server_result = await db.execute(server_query)
    return server_result.scalars().first()
