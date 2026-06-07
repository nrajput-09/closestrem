from pydantic import BaseModel
from datetime import datetime
from typing import Optional, List

# --- Profiles ---
class ProfileBase(BaseModel):
    display_name: Optional[str] = None
    avatar_url: Optional[str] = None
    status_text: str = "Online"

class ProfileResponse(ProfileBase):
    id: int
    user_id: int
    class Config:
        from_attributes = True

# --- Users ---
class UserBase(BaseModel):
    username: str
    email: str

class UserCreate(UserBase):
    password: str

class UserUpdate(BaseModel):
    username: Optional[str] = None
    email: Optional[str] = None
    display_name: Optional[str] = None

class PasswordChange(BaseModel):
    old_password: str
    new_password: str

class UserResponse(UserBase):
    id: int
    created_at: datetime
    profile: Optional[ProfileResponse] = None
    class Config:
        from_attributes = True

# --- Friendships ---
class FriendshipBase(BaseModel):
    friend_id: int

class FriendshipCreate(FriendshipBase):
    pass

class FriendshipResponse(BaseModel):
    id: int
    user_id: int
    friend_id: int
    status: str
    friend: UserResponse
    class Config:
        from_attributes = True

# --- Roles ---
class RoleBase(BaseModel):
    name: str
    color: Optional[str] = None
    permissions: int = 0
    position: int = 0

class RoleCreate(RoleBase):
    pass

class RoleResponse(RoleBase):
    id: int
    server_id: int
    is_default: bool
    class Config:
        from_attributes = True

# --- Categories ---
class CategoryBase(BaseModel):
    name: str
    position: int = 0

class CategoryCreate(CategoryBase):
    pass

class CategoryResponse(CategoryBase):
    id: int
    server_id: int
    class Config:
        from_attributes = True

# --- Channels ---
class ChannelBase(BaseModel):
    name: Optional[str] = None
    channel_type: str = "text"
    category_id: Optional[int] = None
    position: int = 0

class ChannelCreate(ChannelBase):
    pass

class ChannelResponse(ChannelBase):
    id: int
    server_id: Optional[int] = None
    created_at: datetime
    class Config:
        from_attributes = True

# --- Invites ---
class InviteCreate(BaseModel):
    max_uses: int = 0
    expires_in_hours: int = 24

class InviteResponse(BaseModel):
    code: str
    server_id: int
    inviter_id: int
    max_uses: int
    uses: int
    expires_at: Optional[datetime]
    class Config:
        from_attributes = True

# --- Server Members ---
class ServerMemberResponse(BaseModel):
    id: int
    server_id: int
    user_id: int
    joined_at: datetime
    role_ids: str
    user: UserResponse
    class Config:
        from_attributes = True

# --- Servers ---
class ServerBase(BaseModel):
    name: str
    icon_url: Optional[str] = None

class ServerCreate(ServerBase):
    pass

class ServerResponse(ServerBase):
    id: int
    owner_id: int
    created_at: datetime
    channels: List[ChannelResponse] = []
    categories: List[CategoryResponse] = []
    roles: List[RoleResponse] = []
    members: List[ServerMemberResponse] = []
    class Config:
        from_attributes = True

# --- Messages ---
class MessageBase(BaseModel):
    message_type: str = "text"
    content: str

class MessageCreate(MessageBase):
    pass

class MessageResponse(MessageBase):
    id: int
    channel_id: int
    sender_id: int
    created_at: datetime
    sender: UserResponse
    class Config:
        from_attributes = True
