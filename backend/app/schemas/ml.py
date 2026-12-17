"""Pydantic schemas for ML transaction categorisation endpoints."""

from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


class CategorizeRequest(BaseModel):
    """Request payload for automatic transaction categorisation."""

    description: str = Field(..., min_length=1, max_length=500)
    transaction_type: Optional[Literal["expense", "income"]] = None

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str) -> str:
        """Trim description and reject blank strings."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Description cannot be empty")
        return cleaned

    @field_validator("transaction_type", mode="before")
    @classmethod
    def normalize_empty_transaction_type(cls, value: object) -> object:
        """Convert empty/whitespace transaction_type strings to None for auto-detection."""
        if isinstance(value, str):
            cleaned = value.strip().lower()
            return cleaned or None
        return value


class CategoryPredictionItem(BaseModel):
    """Single candidate category, its transaction type, and predicted probability."""

    category: str
    transaction_type: Optional[Literal["expense", "income"]] = None
    confidence: float = Field(..., ge=0.0, le=1.0)


class CategorizeResponse(BaseModel):
    """Prediction response returned by POST /api/ml/categorize."""

    predicted_category: str
    predicted_type: Optional[Literal["expense", "income"]] = None
    confidence: float = Field(..., ge=0.0, le=1.0)
    top_3: list[CategoryPredictionItem]
    needs_review: bool
