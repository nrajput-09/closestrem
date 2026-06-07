from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload
from backend.database import get_db
from backend import models, schemas
from jose import jwt, JWTError
from backend.routers.auth import pwd_context

router = APIRouter(prefix="/users", tags=["Users"])
SECRET_KEY = "my_super_secret_jwt_key"
ALGORITHM = "HS256"

async def get_current_user(token: str, db: AsyncSession):
    try:
        # Note: Depending on frontend headers, the token might come as "Bearer <token>"
        if token.startswith("Bearer "):
            token = token[7:]
            
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise HTTPException(status_code=401)
        query = select(models.User).options(selectinload(models.User.profile)).where(models.User.username == username)
        result = await db.execute(query)
        user = result.scalars().first()
        if user is None:
            raise HTTPException(status_code=401)
        return user
    except JWTError:
        raise HTTPException(status_code=401)

from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
security = HTTPBearer()

@router.get("/me", response_model=schemas.UserResponse)
async def read_users_me(credentials: HTTPAuthorizationCredentials = Depends(security), db: AsyncSession = Depends(get_db)):
    """
    Fetch the currently logged in user's profile information.
    """
    token = credentials.credentials
    user = await get_current_user(token, db)
    return user

@router.put("/me", response_model=schemas.UserResponse)
async def update_users_me(user_update: schemas.UserUpdate, credentials: HTTPAuthorizationCredentials = Depends(security), db: AsyncSession = Depends(get_db)):
    """
    Update the current user's profile information.
    """
    token = credentials.credentials
    user = await get_current_user(token, db)

    if user_update.username:
        # Check if username is taken
        query = select(models.User).where(models.User.username == user_update.username)
        res = await db.execute(query)
        if res.scalars().first():
            raise HTTPException(status_code=400, detail="Username already taken")
        user.username = user_update.username

    if user_update.email:
        user.email = user_update.email

    if user_update.display_name and user.profile:
        user.profile.display_name = user_update.display_name

    await db.commit()
    await db.refresh(user)
    return user

@router.post("/me/password")
async def change_password(passwords: schemas.PasswordChange, credentials: HTTPAuthorizationCredentials = Depends(security), db: AsyncSession = Depends(get_db)):
    """
    Change user password.
    """
    token = credentials.credentials
    user = await get_current_user(token, db)

    if not pwd_context.verify(passwords.old_password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect old password")

    user.hashed_password = pwd_context.hash(passwords.new_password)
    await db.commit()
    return {"message": "Password updated successfully"}
