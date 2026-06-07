from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from backend.database import get_db
from backend import models
from typing import Dict, List

router = APIRouter(prefix="/voice", tags=["Voice"])

class SignalingManager:
    def __init__(self):
        # channel_id -> list of connected WebSockets
        self.active_connections: Dict[int, List[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, channel_id: int):
        await websocket.accept()
        if channel_id not in self.active_connections:
            self.active_connections[channel_id] = []
        self.active_connections[channel_id].append(websocket)

    def disconnect(self, websocket: WebSocket, channel_id: int):
        if channel_id in self.active_connections:
            self.active_connections[channel_id].remove(websocket)

    async def broadcast(self, message: dict, channel_id: int, exclude: WebSocket = None):
        """
        Broadcast SDP offers, answers, ICE candidates, or Movie Vault sync events.
        """
        if channel_id in self.active_connections:
            for connection in self.active_connections[channel_id]:
                if connection != exclude:
                    await connection.send_json(message)

signaling_manager = SignalingManager()

@router.websocket("/ws/{channel_id}")
async def voice_websocket_endpoint(websocket: WebSocket, channel_id: int):
    """
    WebRTC Signaling and Sync-Streaming WebSocket.
    Because WebRTC requires peer-to-peer connection establishment, this endpoint
    simply relays JSON messages between clients in the same channel.
    """
    await signaling_manager.connect(websocket, channel_id)
    try:
        while True:
            # Receive signaling data from a peer
            data = await websocket.receive_json()
            
            # Relay the message to all other peers in the room
            # We don't save this to the DB because WebRTC signaling is ephemeral
            await signaling_manager.broadcast(data, channel_id, exclude=websocket)
            
    except WebSocketDisconnect:
        signaling_manager.disconnect(websocket, channel_id)
        # Notify others that a peer left
        await signaling_manager.broadcast({"type": "peer-left"}, channel_id)
