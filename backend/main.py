from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.routers import auth, servers, chat, users, friends, voice

app = FastAPI(title="CloseStream API", description="Discord-clone Backend API")

# Configure CORS for frontend access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000", "https://closestream.vercel.app"], # Add Vercel URL
    allow_origin_regex="https://.*\.vercel\.app", # Allow any vercel preview deployments
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(servers.router)
app.include_router(chat.router)
app.include_router(friends.router)
app.include_router(voice.router)

@app.get("/")
def read_root():
    return {"message": "Welcome to the CloseStream Discord-style API"}
