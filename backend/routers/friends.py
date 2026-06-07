from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload
from backend.database import get_db
from backend import models, schemas
from jose import jwt, JWTError

router = APIRouter(prefix="/friends", tags=["Friends"])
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

@router.get("/", response_model=list[schemas.FriendshipResponse])
async def list_friends(token: str, db: AsyncSession = Depends(get_db)):
    user = await get_current_user(token, db)
    # Fetch where user is either side of the friendship
    query = select(models.Friendship).options(
        selectinload(models.Friendship.friend).selectinload(models.User.profile),
        selectinload(models.Friendship.user).selectinload(models.User.profile)
    ).where(
        (models.Friendship.user_id == user.id) | (models.Friendship.friend_id == user.id)
    )
    result = await db.execute(query)
    friendships = result.scalars().all()
    
    # Standardize the response so 'friend' is always the OTHER person
    for f in friendships:
        if f.user_id != user.id:
            # swap so 'friend' field points to the other user
            f.friend = f.user
            f.friend_id = f.user_id
            
    return friendships

@router.post("/request")
async def send_friend_request(username: str, token: str, db: AsyncSession = Depends(get_db)):
    user = await get_current_user(token, db)
    
    # Find target user
    query = select(models.User).where(models.User.username == username)
    result = await db.execute(query)
    target_user = result.scalars().first()
    
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
    if target_user.id == user.id:
        raise HTTPException(status_code=400, detail="Cannot add yourself")
        
    # Check if exists
    existing_query = select(models.Friendship).where(
        ((models.Friendship.user_id == user.id) & (models.Friendship.friend_id == target_user.id)) |
        ((models.Friendship.user_id == target_user.id) & (models.Friendship.friend_id == user.id))
    )
    existing = (await db.execute(existing_query)).scalars().first()
    
    if existing:
        raise HTTPException(status_code=400, detail="Friendship already exists")
        
    new_friend = models.Friendship(user_id=user.id, friend_id=target_user.id, status="pending")
    db.add(new_friend)
    await db.commit()
    return {"detail": "Friend request sent"}

@router.post("/accept/{friend_id}")
async def accept_friend_request(friend_id: int, token: str, db: AsyncSession = Depends(get_db)):
    user = await get_current_user(token, db)
    
    query = select(models.Friendship).where(
        (models.Friendship.user_id == friend_id) & 
        (models.Friendship.friend_id == user.id) &
        (models.Friendship.status == "pending")
    )
    result = await db.execute(query)
    friendship = result.scalars().first()
    
    if not friendship:
        raise HTTPException(status_code=404, detail="Friend request not found")
        
    friendship.status = "accepted"
    await db.commit()
    
    # Check if DM channel already exists
    dm_query = select(models.Channel).where(
        (models.Channel.channel_type == "dm") &
        (models.Channel.server_id == None)
    ).join(models.ChannelMember).where(models.ChannelMember.user_id.in_([user.id, friend_id]))
    # This is a naive check. A true check requires exact match of both users.
    # For MVP, we'll just always create a new DM channel.
    
    new_dm = models.Channel(channel_type="dm")
    db.add(new_dm)
    await db.commit()
    await db.refresh(new_dm)
    
    m1 = models.ChannelMember(channel_id=new_dm.id, user_id=user.id)
    m2 = models.ChannelMember(channel_id=new_dm.id, user_id=friend_id)
    db.add_all([m1, m2])
    await db.commit()
    
    return {"detail": "Friend request accepted"}

@router.get("/dms")
async def list_dms(token: str, db: AsyncSession = Depends(get_db)):
    user = await get_current_user(token, db)
    
    query = select(models.Channel).join(models.ChannelMember).options(
        selectinload(models.Channel.dm_members).selectinload(models.ChannelMember.user).selectinload(models.User.profile)
    ).where(models.ChannelMember.user_id == user.id).where(models.Channel.channel_type == "dm")
    
    result = await db.execute(query)
    return result.scalars().all()
