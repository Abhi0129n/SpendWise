"""Budget API routes for creating, listing, updating, and deleting spending budgets."""

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.budget import BudgetCreate, BudgetResponse, BudgetUpdate
from app.services.analytics_service import (
    create_budget,
    delete_budget,
    list_active_budgets,
    update_budget,
)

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


@router.put("/{budget_id}", response_model=BudgetResponse)
def update_user_budget(
    budget_id: int,
    payload: BudgetUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BudgetResponse:
    """Update an existing budget and re-evaluate threshold alerts."""
    return update_budget(db, current_user.id, budget_id, payload)


@router.delete("/{budget_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user_budget(
    budget_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Delete a budget owned by the authenticated user."""
    delete_budget(db, current_user.id, budget_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
