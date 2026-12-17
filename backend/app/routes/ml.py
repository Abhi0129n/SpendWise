"""Machine learning API routes for automatic transaction categorisation."""

from fastapi import APIRouter, Depends

from app.core.security import get_current_user
from app.models.user import User
from app.schemas.ml import CategorizeRequest, CategorizeResponse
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
