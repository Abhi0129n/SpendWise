"""Pydantic schemas for transaction CRUD requests and responses."""

from datetime import date, datetime
from decimal import Decimal
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.category import CategoryType


class TransactionCreate(BaseModel):
    """Request payload for creating an income or expense transaction."""

    category_id: Optional[int] = Field(default=None, gt=0)
    type: CategoryType
    amount: Decimal = Field(..., gt=Decimal("0"), max_digits=12, decimal_places=2)
    currency: str = Field(default="INR", min_length=1, max_length=3)
    description: Optional[str] = Field(default=None, max_length=255)
    notes: Optional[str] = Field(default=None)
    transaction_date: date

    @field_validator("currency")
    @classmethod
    def normalize_currency(cls, value: str) -> str:
        """Trim and uppercase currency codes."""
        cleaned = value.strip().upper()
        if not cleaned:
            raise ValueError("Currency cannot be empty")
        return cleaned

    @field_validator("description", "notes")
    @classmethod
    def strip_optional_text(cls, value: Optional[str]) -> Optional[str]:
        """Trim optional text fields and normalize empty strings to None."""
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class TransactionUpdate(BaseModel):
    """Request payload for updating an existing transaction."""

    category_id: Optional[int] = Field(default=None, gt=0)
    type: Optional[CategoryType] = None
    amount: Optional[Decimal] = Field(
        default=None, gt=Decimal("0"), max_digits=12, decimal_places=2
    )
    currency: Optional[str] = Field(default=None, min_length=1, max_length=3)
    description: Optional[str] = Field(default=None, max_length=255)
    notes: Optional[str] = Field(default=None)
    transaction_date: Optional[date] = None

    @field_validator("currency")
    @classmethod
    def normalize_currency(cls, value: Optional[str]) -> Optional[str]:
        """Trim and uppercase currency codes when provided."""
        if value is None:
            return None
        cleaned = value.strip().upper()
        if not cleaned:
            raise ValueError("Currency cannot be empty")
        return cleaned

    @field_validator("description", "notes")
    @classmethod
    def strip_optional_text(cls, value: Optional[str]) -> Optional[str]:
        """Trim optional text fields and normalize empty strings to None."""
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class TransactionResponse(BaseModel):
    """Serialized transaction representation."""

    id: int
    user_id: int
    category_id: Optional[int] = None
    type: CategoryType
    amount: Decimal
    currency: str
    description: Optional[str] = None
    notes: Optional[str] = None
    transaction_date: date
    is_recurring: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
