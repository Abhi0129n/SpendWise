"""Pydantic schemas for ML transaction categorisation and anomaly detection."""

from datetime import date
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


class AnomalyItem(BaseModel):
    """Single flagged unusual expense transaction with explanation and severity."""

    transaction_id: int
    description: Optional[str] = None
    category_name: str
    amount: float
    currency: str = "INR"
    transaction_date: date
    severity: Literal["high", "medium"]
    anomaly_score: float = Field(..., ge=0.0, le=1.0)
    reason: str
    detection_method: Literal["statistical", "isolation_forest", "both"]


class AnomaliesResponse(BaseModel):
    """Response payload for GET /api/ml/anomalies."""

    month: Optional[str] = None
    total_analyzed: int
    anomaly_count: int
    has_enough_data: bool
    message: str
    anomalies: list[AnomalyItem]
