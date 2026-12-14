"""Pydantic schemas for user responses."""

from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr


class UserResponse(BaseModel):
    """Public representation of a SpendWise user (excludes password_hash)."""

    id: int
    email: EmailStr
    full_name: str
    currency: str
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
