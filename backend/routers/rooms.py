from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from typing import List

from backend import schemas, models
from backend.database import get_db
from backend.auth import get_current_user

router = APIRouter(prefix="/rooms", tags=["Rooms"])

@router.post("/", response_model=schemas.RoomResponse, status_code=status.HTTP_201_CREATED)
async def create_room(room: schemas.RoomCreate, db: AsyncSession = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    # Check if room already exists
    result = await db.execute(select(models.Room).filter(models.Room.name == room.name))
    existing_room = result.scalars().first()
    if existing_room:
        raise HTTPException(status_code=400, detail="Room with this name already exists")
    
    new_room = models.Room(name=room.name, created_by_id=current_user.id)
    db.add(new_room)
    await db.commit()
    await db.refresh(new_room)
    return new_room

@router.get("/", response_model=List[schemas.RoomResponse])
async def list_rooms(db: AsyncSession = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    result = await db.execute(select(models.Room))
    rooms = result.scalars().all()
    return rooms

@router.delete("/{room_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_room(room_id: int, db: AsyncSession = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    result = await db.execute(select(models.Room).filter(models.Room.id == room_id))
    room = result.scalars().first()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    if room.created_by_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this room")
    
    # Delete associated messages first
    from sqlalchemy import delete
    await db.execute(delete(models.Message).where(models.Message.room_id == room_id))
    await db.delete(room)
    await db.commit()

@router.get("/{room_id}/messages", response_model=List[schemas.MessageResponse])
async def get_room_messages(room_id: int, db: AsyncSession = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    from sqlalchemy.orm import selectinload
    result = await db.execute(
        select(models.Message)
        .options(selectinload(models.Message.sender))
        .filter(models.Message.room_id == room_id)
        .order_by(models.Message.created_at.asc())
    )
    return result.scalars().all()
