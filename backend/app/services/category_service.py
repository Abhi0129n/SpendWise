"""Category domain logic and idempotent default category seeding."""

from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import func, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.category import Category
from app.schemas.category import CategoryCreate, CategoryType

DEFAULT_EXPENSE_CATEGORIES: tuple[tuple[str, str, str], ...] = (
    ("Food & Dining", "utensils", "#EF4444"),
    ("Transportation", "car", "#F59E0B"),
    ("Shopping", "shopping-bag", "#EC4899"),
    ("Bills & Utilities", "receipt", "#6366F1"),
    ("Entertainment", "film", "#8B5CF6"),
    ("Health & Medical", "heart-pulse", "#10B981"),
    ("Education", "graduation-cap", "#3B82F6"),
    ("Rent & Housing", "home", "#0EA5E9"),
    ("Other Expense", "circle-ellipsis", "#64748B"),
)

DEFAULT_INCOME_CATEGORIES: tuple[tuple[str, str, str], ...] = (
    ("Salary", "wallet", "#22C55E"),
    ("Freelance", "laptop", "#14B8A6"),
    ("Investments", "trending-up", "#06B6D4"),
    ("Refunds", "rotate-ccw", "#84CC16"),
    ("Other Income", "plus-circle", "#64748B"),
)


def seed_default_categories(db: Session) -> list[Category]:
    """Insert missing global default categories (user_id=None, is_default=True) idempotently."""
    existing_defaults = (
        db.query(Category.name, Category.type)
        .filter(Category.user_id.is_(None))
        .all()
    )
    existing_keys = {(name.strip().lower(), cat_type) for name, cat_type in existing_defaults}

    created: list[Category] = []
    seed_groups = (
        ("expense", DEFAULT_EXPENSE_CATEGORIES),
        ("income", DEFAULT_INCOME_CATEGORIES),
    )
    for cat_type, items in seed_groups:
        for name, icon, color in items:
            key = (name.lower(), cat_type)
            if key in existing_keys:
                continue
            category = Category(
                user_id=None,
                name=name,
                type=cat_type,
                icon=icon,
                color=color,
                is_default=True,
            )
            db.add(category)
            created.append(category)
            existing_keys.add(key)

    if created:
        db.commit()
        for category in created:
            db.refresh(category)

    return created


def list_categories_for_user(
    db: Session,
    user_id: int,
    category_type: Optional[CategoryType] = None,
) -> list[Category]:
    """Return global default categories and the user's custom categories."""
    query = db.query(Category).filter(
        or_(Category.user_id.is_(None), Category.user_id == user_id)
    )
    if category_type is not None:
        query = query.filter(Category.type == category_type)

    return query.order_by(
        Category.is_default.desc(),
        Category.type.asc(),
        Category.name.asc(),
        Category.id.asc(),
    ).all()


def create_user_category(db: Session, user_id: int, payload: CategoryCreate) -> Category:
    """Create a custom category for user_id, rejecting case-insensitive duplicates."""
    normalized_name = payload.name.lower()
    existing = (
        db.query(Category)
        .filter(
            Category.user_id == user_id,
            func.lower(Category.name) == normalized_name,
            Category.type == payload.type,
        )
        .first()
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A category with this name and type already exists",
        )

    category = Category(
        user_id=user_id,
        name=payload.name,
        type=payload.type,
        icon=payload.icon,
        color=payload.color,
        is_default=False,
    )
    db.add(category)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A category with this name and type already exists",
        ) from exc

    db.refresh(category)
    return category


def delete_user_category(db: Session, user_id: int, category_id: int) -> None:
    """Delete a custom category owned by user_id; reject defaults with 403 and others with 404."""
    category = db.query(Category).filter(Category.id == category_id).first()
    if category is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Category not found",
        )

    if category.is_default or category.user_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Default categories cannot be deleted",
        )

    if category.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Category not found",
        )

    db.delete(category)
    db.commit()


def get_accessible_category(
    db: Session,
    category_id: int,
    user_id: int,
    expected_type: Optional[CategoryType] = None,
) -> Category:
    """Resolve a category that is global or owned by user_id and optionally matches expected_type."""
    category = (
        db.query(Category)
        .filter(
            Category.id == category_id,
            or_(Category.user_id.is_(None), Category.user_id == user_id),
        )
        .first()
    )
    if category is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Category not found",
        )

    if expected_type is not None and category.type != expected_type:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Category type '{category.type}' does not match '{expected_type}'",
        )

    return category
