from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload
from backend.database import get_db
from backend import models, schemas
from jose import jwt, JWTError
from typing import Dict, List

router = APIRouter(prefix="/channels", tags=["Chat"])
SECRET_KEY = "my_super_secret_jwt_key"
ALGORITHM = "HS256"

class ConnectionManager:
    def __init__(self):
        # channel_id -> list of WebSockets
        self.active_connections: Dict[int, List[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, channel_id: int):
        await websocket.accept()
        if channel_id not in self.active_connections:
            self.active_connections[channel_id] = []
        self.active_connections[channel_id].append(websocket)

    def disconnect(self, websocket: WebSocket, channel_id: int):
        if channel_id in self.active_connections:
            self.active_connections[channel_id].remove(websocket)

    async def broadcast(self, message: dict, channel_id: int):
        if channel_id in self.active_connections:
            for connection in self.active_connections[channel_id]:
                await connection.send_json(message)

manager = ConnectionManager()

async def get_current_user_ws(token: str, db: AsyncSession):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            return None
        query = select(models.User).where(models.User.username == username)
        result = await db.execute(query)
        user = result.scalars().first()
        return user
    except JWTError:
        return None

@router.websocket("/ws/{channel_id}")
async def websocket_endpoint(websocket: WebSocket, channel_id: int, token: str, db: AsyncSession = Depends(get_db)):
    """
    WebSocket endpoint for a specific channel.
    Handles plain text chat messages and broadcasts them.
    """
    user = await get_current_user_ws(token, db)
    if not user:
        await websocket.close(code=1008)
        return

    await manager.connect(websocket, channel_id)
    try:
        while True:
            # Receive plain text JSON payload from client
            payload = await websocket.receive_json()

            # Save to Database
            new_msg = models.Message(
                channel_id=channel_id,
                sender_id=user.id,
                message_type=payload.get('message_type', 'text'),
                content=payload.get('content')
            )
            db.add(new_msg)
            await db.commit()
            await db.refresh(new_msg)

            # Construct broadcast message
            # Fetch user's profile to include display name and avatar
            profile_query = select(models.Profile).where(models.Profile.user_id == user.id)
            prof_result = await db.execute(profile_query)
            profile = prof_result.scalars().first()
            
            display_name = profile.display_name if profile and profile.display_name else user.username
            
            broadcast_msg = {
                "id": new_msg.id,
                "channel_id": channel_id,
                "sender_id": user.id,
                "message_type": new_msg.message_type,
                "content": new_msg.content,
                "created_at": new_msg.created_at.isoformat(),
                "sender": {
                    "id": user.id,
                    "username": user.username,
                    "email": user.email,
                    "created_at": user.created_at.isoformat(),
                    "profile": {
                        "display_name": display_name,
                        "avatar_url": profile.avatar_url if profile else None,
                        "status_text": profile.status_text if profile else "Online"
                    }
                }
            }

            await manager.broadcast(broadcast_msg, channel_id)
            
    except WebSocketDisconnect:
        manager.disconnect(websocket, channel_id)

@router.get("/{channel_id}/messages", response_model=list[schemas.MessageResponse])
async def get_messages(channel_id: int, db: AsyncSession = Depends(get_db)):
    """
    Fetch message history for a channel.
    In Phase 3, we will add pagination here. For now, fetch all.
    """
    query = select(models.Message).options(
        selectinload(models.Message.sender).selectinload(models.User.profile)
    ).where(models.Message.channel_id == channel_id).order_by(models.Message.created_at.asc())
    
    result = await db.execute(query)
    messages = result.scalars().all()
    return messages
