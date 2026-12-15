"""Category API routes for listing, creating, and deleting categories."""

from typing import Optional

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.category import CategoryCreate, CategoryResponse, CategoryType
from app.services.category_service import (
    create_user_category,
    delete_user_category,
    list_categories_for_user,
)

router = APIRouter(prefix="/api/categories", tags=["Categories"])


@router.get("", response_model=list[CategoryResponse])
def get_categories(
    type: Optional[CategoryType] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[CategoryResponse]:
    """List global default categories and the authenticated user's custom categories."""
    return list_categories_for_user(db, current_user.id, category_type=type)


@router.post(
    "",
    response_model=CategoryResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_category(
    payload: CategoryCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CategoryResponse:
    """Create a new custom category owned by the authenticated user."""
    return create_user_category(db, current_user.id, payload)


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(
    category_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Delete a custom category owned by the authenticated user."""
    delete_user_category(db, current_user.id, category_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
