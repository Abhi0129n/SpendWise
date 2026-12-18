"""Application configuration settings loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


def normalize_database_url(url: str) -> str:
    """Normalize PostgreSQL URLs to use the psycopg (v3) SQLAlchemy driver."""
    cleaned = url.strip()
    if cleaned.startswith("postgres://"):
        return cleaned.replace("postgres://", "postgresql+psycopg://", 1)
    if cleaned.startswith("postgresql://"):
        return cleaned.replace("postgresql://", "postgresql+psycopg://", 1)
    return cleaned


class Settings(BaseSettings):
    """Central configuration for the SpendWise FastAPI backend."""

    APP_NAME: str = "SpendWise API"
    APP_ENV: str = "development"
    DEBUG: bool = True

    # PostgreSQL / Supabase connection URL
    # Format: postgresql://user:password@host:5432/postgres
    DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/postgres"

    # JWT Authentication
    SECRET_KEY: str = "change-this-to-a-secure-random-secret-key"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Optional Web Push (VAPID) configuration for background/closed-app push delivery
    VAPID_PUBLIC_KEY: str = ""
    VAPID_PRIVATE_KEY: str = ""
    VAPID_CLAIMS_EMAIL: str = "mailto:admin@spendwise.local"

    # Groq AI Expense Analyser Chat
    GROQ_API_KEY: str = ""

    model_config = SettingsConfigDict(
        env_file=(".env", str(BACKEND_DIR / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def sqlalchemy_database_url(self) -> str:
        """Return a SQLAlchemy-compatible PostgreSQL connection URL."""
        return normalize_database_url(self.DATABASE_URL)

    @property
    def cors_origins_list(self) -> list[str]:
        """Parse comma-separated CORS origins into a clean list."""
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()


settings = get_settings()
