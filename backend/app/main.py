"""Main entry point for the SpendWise FastAPI backend."""

import os
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

app = FastAPI(
    title=os.getenv("APP_NAME", "SpendWise API"),
    description="Backend API for SpendWise – Intelligent Expense Tracker.",
    version="0.1.0",
)

cors_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in cors_origins if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/", tags=["Health"])
def read_root():
    """Return basic API status."""
    return {"message": "SpendWise API is running"}


@app.get("/health", tags=["Health"])
def health_check():
    """Return service health status."""
    return {"status": "ok"}
