"""Machine learning API routes for automatic categorisation and anomaly detection."""

from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.ml import AnomaliesResponse, CategorizeRequest, CategorizeResponse
from app.services.anomaly_service import detect_spending_anomalies
from app.services.ml_service import categorize_transaction

router = APIRouter(prefix="/api/ml", tags=["Machine Learning"])


@router.post("/categorize", response_model=CategorizeResponse)
def categorize_expense(
    payload: CategorizeRequest,
    current_user: User = Depends(get_current_user),
) -> CategorizeResponse:
    """Predict a transaction category and top-3 confidence scores."""
    _ = current_user
    return categorize_transaction(
        description=payload.description,
        transaction_type=payload.transaction_type,
    )


@router.get("/anomalies", response_model=AnomaliesResponse)
def get_spending_anomalies(
    month: Optional[str] = Query(
        default=None,
        pattern=r"^\d{4}-(0[1-9]|1[0-2])$",
        description="Optional month filter formatted as YYYY-MM.",
    ),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnomaliesResponse:
    """Detect unusual expense transactions for the authenticated user."""
    return detect_spending_anomalies(db, current_user.id, month=month)
