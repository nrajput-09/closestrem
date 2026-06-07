from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Boolean, BigInteger
from sqlalchemy.orm import relationship
from datetime import datetime
from backend.database import Base

class Permissions:
    ADMINISTRATOR = 1 << 0
    MANAGE_SERVER = 1 << 1
    MANAGE_ROLES = 1 << 2
    MANAGE_CHANNELS = 1 << 3
    VIEW_CHANNEL = 1 << 4
    SEND_MESSAGES = 1 << 5
    CONNECT_VOICE = 1 << 6

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    created_at = Column(DateTime, default=datetime.utcnow)

    profile = relationship("Profile", back_populates="user", uselist=False, cascade="all, delete")
    server_memberships = relationship("ServerMember", back_populates="user", cascade="all, delete")
    # We will query friendships directly rather than bidirectional relationships to avoid recursion

class Profile(Base):
    __tablename__ = "profiles"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True)
    display_name = Column(String, nullable=True)
    avatar_url = Column(String, nullable=True) 
    status_text = Column(String, default="Online")
    user = relationship("User", back_populates="profile")

class Server(Base):
    __tablename__ = "servers"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    icon_url = Column(String, nullable=True)
    owner_id = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.utcnow)

    owner = relationship("User")
    channels = relationship("Channel", back_populates="server", cascade="all, delete")
    categories = relationship("Category", back_populates="server", cascade="all, delete")
    roles = relationship("Role", back_populates="server", cascade="all, delete")
    members = relationship("ServerMember", back_populates="server", cascade="all, delete")
    invites = relationship("Invite", back_populates="server", cascade="all, delete")

class Category(Base):
    __tablename__ = "categories"
    id = Column(Integer, primary_key=True, index=True)
    server_id = Column(Integer, ForeignKey("servers.id"))
    name = Column(String, index=True)
    position = Column(Integer, default=0)

    server = relationship("Server", back_populates="categories")
    channels = relationship("Channel", back_populates="category")

class Channel(Base):
    __tablename__ = "channels"
    id = Column(Integer, primary_key=True, index=True)
    server_id = Column(Integer, ForeignKey("servers.id"), nullable=True) # NULL means it's a DM channel
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=True)
    name = Column(String, index=True, nullable=True) # Can be null for DMs
    channel_type = Column(String, default="text") # "text", "voice", "dm"
    position = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)

    server = relationship("Server", back_populates="channels")
    category = relationship("Category", back_populates="channels")
    messages = relationship("Message", back_populates="channel", cascade="all, delete")
    permission_overrides = relationship("PermissionOverride", back_populates="channel", cascade="all, delete")
    dm_members = relationship("ChannelMember", back_populates="channel", cascade="all, delete")

class ChannelMember(Base):
    """ Used to track who is in a Direct Message (DM) Channel """
    __tablename__ = "channel_members"
    id = Column(Integer, primary_key=True, index=True)
    channel_id = Column(Integer, ForeignKey("channels.id"))
    user_id = Column(Integer, ForeignKey("users.id"))
    
    channel = relationship("Channel", back_populates="dm_members")
    user = relationship("User")

class Role(Base):
    __tablename__ = "roles"
    id = Column(Integer, primary_key=True, index=True)
    server_id = Column(Integer, ForeignKey("servers.id"))
    name = Column(String)
    color = Column(String, nullable=True)
    permissions = Column(BigInteger, default=0)
    position = Column(Integer, default=0)
    is_default = Column(Boolean, default=False)

    server = relationship("Server", back_populates="roles")
    overrides = relationship("PermissionOverride", back_populates="role", cascade="all, delete")

class ServerMember(Base):
    __tablename__ = "server_members"
    id = Column(Integer, primary_key=True, index=True)
    server_id = Column(Integer, ForeignKey("servers.id"))
    user_id = Column(Integer, ForeignKey("users.id"))
    joined_at = Column(DateTime, default=datetime.utcnow)
    
    server = relationship("Server", back_populates="members")
    user = relationship("User", back_populates="server_memberships")
    role_ids = Column(String, default="") 

class PermissionOverride(Base):
    __tablename__ = "permission_overrides"
    id = Column(Integer, primary_key=True, index=True)
    channel_id = Column(Integer, ForeignKey("channels.id"))
    role_id = Column(Integer, ForeignKey("roles.id"))
    allow_bitmask = Column(BigInteger, default=0)
    deny_bitmask = Column(BigInteger, default=0)

    channel = relationship("Channel", back_populates="permission_overrides")
    role = relationship("Role", back_populates="overrides")

class Invite(Base):
    __tablename__ = "invites"
    code = Column(String, primary_key=True, index=True)
    server_id = Column(Integer, ForeignKey("servers.id"))
    inviter_id = Column(Integer, ForeignKey("users.id"))
    max_uses = Column(Integer, default=0)
    uses = Column(Integer, default=0)
    expires_at = Column(DateTime, nullable=True)

    server = relationship("Server", back_populates="invites")
    inviter = relationship("User")

class Message(Base):
    __tablename__ = "messages"
    id = Column(Integer, primary_key=True, index=True)
    channel_id = Column(Integer, ForeignKey("channels.id"))
    sender_id = Column(Integer, ForeignKey("users.id"))
    message_type = Column(String, default="text")
    content = Column(String)
    created_at = Column(DateTime, default=datetime.utcnow)

    sender = relationship("User")
    channel = relationship("Channel", back_populates="messages")

class Friendship(Base):
    __tablename__ = "friendships"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    friend_id = Column(Integer, ForeignKey("users.id"))
    status = Column(String, default="pending") # "pending", "accepted", "blocked"
    
    user = relationship("User", foreign_keys=[user_id])
    friend = relationship("User", foreign_keys=[friend_id])
