"""Pydantic schemas for authentication requests and token responses."""

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.schemas.user import UserResponse


class UserRegister(BaseModel):
    """Request payload for registering a new user account."""

    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    full_name: str = Field(..., min_length=2, max_length=120)
    currency: str = Field(default="INR", min_length=1, max_length=3)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        """Trim whitespace and lowercase email addresses."""
        return value.strip().lower() if isinstance(value, str) else value

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        """Trim full_name and ensure it meets minimum length."""
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters long")
        return cleaned

    @field_validator("currency")
    @classmethod
    def normalize_currency(cls, value: str) -> str:
        """Trim and uppercase currency codes."""
        cleaned = value.strip().upper()
        if not cleaned:
            raise ValueError("Currency cannot be empty")
        return cleaned


class UserLogin(BaseModel):
    """Request payload for logging in with email and password."""

    email: EmailStr
    password: str = Field(..., min_length=1)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        """Trim whitespace and lowercase email addresses."""
        return value.strip().lower() if isinstance(value, str) else value


class TokenResponse(BaseModel):
    """Response payload containing a Bearer JWT and user profile."""

    access_token: str
    token_type: str = "bearer"
    user: UserResponse
