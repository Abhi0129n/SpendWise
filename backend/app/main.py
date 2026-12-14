"""Main entry point for the SpendWise FastAPI backend."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.routes.auth import router as auth_router

app = FastAPI(
    title=settings.APP_NAME,
    description="Backend API for SpendWise – Intelligent Expense Tracker.",
    version="0.1.0",
)

default_dev_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]
allowed_origins = list(
    dict.fromkeys([*settings.cors_origins_list, *default_dev_origins])
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)


@app.get("/", tags=["Health"])
def read_root():
    """Return basic API status."""
    return {"message": "SpendWise API is running"}


@app.get("/health", tags=["Health"])
def health_check():
    """Return service health status."""
    return {"status": "ok"}
