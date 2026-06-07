from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from passlib.context import CryptContext
from datetime import timedelta
from jose import jwt, JWTError
from backend.database import get_db
from backend import models, schemas
import os

router = APIRouter(prefix="/auth", tags=["Auth"])

pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")
SECRET_KEY = "my_super_secret_jwt_key"
ALGORITHM = "HS256"

@router.post("/register", response_model=schemas.UserResponse)
async def register(user: schemas.UserCreate, db: AsyncSession = Depends(get_db)):
    """
    Register a new user and create an empty Profile for them.
    We removed the public_key requirement since we dropped E2EE.
    """
    query = select(models.User).where((models.User.username == user.username) | (models.User.email == user.email))
    result = await db.execute(query)
    if result.scalars().first():
        raise HTTPException(status_code=400, detail="Username or Email already registered")

    hashed_password = pwd_context.hash(user.password)
    
    # Create the User
    new_user = models.User(
        username=user.username,
        email=user.email,
        hashed_password=hashed_password
    )
    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)

    # Automatically create a default Profile for the new user
    new_profile = models.Profile(
        user_id=new_user.id,
        display_name=user.username,
        status_text="Online"
    )
    db.add(new_profile)
    await db.commit()
    await db.refresh(new_user) # Refresh user to load the relationship

    return new_user

@router.post("/login")
async def login(user_credentials: schemas.UserCreate, db: AsyncSession = Depends(get_db)):
    """
    Authenticate user and return a JWT token.
    """
    query = select(models.User).where(models.User.username == user_credentials.username)
    result = await db.execute(query)
    user = result.scalars().first()

    if not user or not pwd_context.verify(user_credentials.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Credentials")

    # Generate JWT
    token_data = {"sub": user.username}
    token = jwt.encode(token_data, SECRET_KEY, algorithm=ALGORITHM)

    return {"access_token": token, "token_type": "bearer"}
