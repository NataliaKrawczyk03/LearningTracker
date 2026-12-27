from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import auth, entries, goals, health, lists, tasks

app = FastAPI(title="LearningTracker API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
    # The token is sent in the Authorization header, not a cookie.
    allow_credentials=False,
)

app.include_router(health.router)
app.include_router(auth.auth_router)
app.include_router(auth.users_router)
app.include_router(lists.router)
app.include_router(tasks.router)
app.include_router(goals.router)
app.include_router(entries.router)
