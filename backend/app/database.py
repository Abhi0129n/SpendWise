"""PostgreSQL database connection and session configuration for SpendWise."""

import os
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import normalize_database_url, settings

load_dotenv()

raw_database_url = os.getenv("DATABASE_URL")
DATABASE_URL = (
    normalize_database_url(raw_database_url)
    if raw_database_url
    else settings.sqlalchemy_database_url
)

# pool_pre_ping=True verifies connection health before checkout so idle
# cloud connections on Supabase are recycled cleanly.
engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""


def get_db():
    """Yield a PostgreSQL database session and ensure it closes after the request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
