"""Budget API routes for creating and listing spending budgets."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.budget import BudgetCreate, BudgetResponse
from app.services.analytics_service import create_budget, list_active_budgets

router = APIRouter(prefix="/api/budgets", tags=["Budgets"])


@router.post(
    "",
    response_model=BudgetResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_user_budget(
    payload: BudgetCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BudgetResponse:
    """Create a category spending budget for the authenticated user."""
    return create_budget(db, current_user.id, payload)


@router.get("", response_model=list[BudgetResponse])
def get_user_budgets(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[BudgetResponse]:
    """List active budgets with computed spent, remaining, and percentage metrics."""
    return list_active_budgets(db, current_user.id)
