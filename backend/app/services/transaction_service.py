"""Transaction domain logic and user-scoped CRUD operations."""

from datetime import date
from decimal import Decimal
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.transaction import Transaction
from app.schemas.category import CategoryType
from app.schemas.transaction import TransactionCreate, TransactionUpdate
from app.services.category_service import get_accessible_category
from app.services.notification_service import evaluate_budget_alerts

TWO_PLACES = Decimal("0.01")


def _get_owned_transaction(
    db: Session, user_id: int, transaction_id: int
) -> Transaction:
    """Fetch a transaction owned by user_id or raise 404 Not Found."""
    transaction = (
        db.query(Transaction)
        .filter(Transaction.id == transaction_id, Transaction.user_id == user_id)
        .first()
    )
    if transaction is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transaction not found",
        )
    return transaction


def create_transaction(
    db: Session, user_id: int, payload: TransactionCreate
) -> Transaction:
    """Create a transaction for user_id after validating category ownership and type."""
    if payload.category_id is not None:
        get_accessible_category(
            db,
            category_id=payload.category_id,
            user_id=user_id,
            expected_type=payload.type,
        )

    transaction = Transaction(
        user_id=user_id,
        category_id=payload.category_id,
        type=payload.type,
        amount=payload.amount.quantize(TWO_PLACES),
        currency=payload.currency,
        description=payload.description,
        notes=payload.notes,
        transaction_date=payload.transaction_date,
    )
    db.add(transaction)
    db.commit()
    db.refresh(transaction)
    if transaction.type == "expense":
        evaluate_budget_alerts(
            db, user_id, target_dates=[transaction.transaction_date]
        )
    return transaction


def list_transactions(
    db: Session,
    user_id: int,
    *,
    search: Optional[str] = None,
    category_id: Optional[int] = None,
    transaction_type: Optional[CategoryType] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    limit: int = 50,
    offset: int = 0,
) -> list[Transaction]:
    """List transactions owned by user_id with optional filtering and pagination."""
    query = db.query(Transaction).filter(Transaction.user_id == user_id)

    if search and search.strip():
        query = query.filter(Transaction.description.ilike(f"%{search.strip()}%"))
    if category_id is not None:
        query = query.filter(Transaction.category_id == category_id)
    if transaction_type is not None:
        query = query.filter(Transaction.type == transaction_type)
    if start_date is not None:
        query = query.filter(Transaction.transaction_date >= start_date)
    if end_date is not None:
        query = query.filter(Transaction.transaction_date <= end_date)

    return (
        query.order_by(Transaction.transaction_date.desc(), Transaction.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )


def get_transaction(db: Session, user_id: int, transaction_id: int) -> Transaction:
    """Return a single transaction owned by user_id."""
    return _get_owned_transaction(db, user_id, transaction_id)


def update_transaction(
    db: Session,
    user_id: int,
    transaction_id: int,
    payload: TransactionUpdate,
) -> Transaction:
    """Update a transaction owned by user_id while preserving category/type consistency."""
    transaction = _get_owned_transaction(db, user_id, transaction_id)
    old_date = transaction.transaction_date
    old_type = transaction.type
    fields_set = payload.model_fields_set

    effective_type = (
        payload.type
        if "type" in fields_set and payload.type is not None
        else transaction.type
    )
    effective_category_id = (
        payload.category_id
        if "category_id" in fields_set
        else transaction.category_id
    )

    if effective_category_id is not None:
        get_accessible_category(
            db,
            category_id=effective_category_id,
            user_id=user_id,
            expected_type=effective_type,
        )

    if "category_id" in fields_set:
        transaction.category_id = payload.category_id
    if "type" in fields_set and payload.type is not None:
        transaction.type = payload.type
    if "amount" in fields_set and payload.amount is not None:
        transaction.amount = payload.amount.quantize(TWO_PLACES)
    if "currency" in fields_set and payload.currency is not None:
        transaction.currency = payload.currency
    if "description" in fields_set:
        transaction.description = payload.description
    if "notes" in fields_set:
        transaction.notes = payload.notes
    if "transaction_date" in fields_set and payload.transaction_date is not None:
        transaction.transaction_date = payload.transaction_date

    db.commit()
    db.refresh(transaction)
    if old_type == "expense" or transaction.type == "expense":
        evaluate_budget_alerts(
            db,
            user_id,
            target_dates=[old_date, transaction.transaction_date],
        )
    return transaction


def delete_transaction(db: Session, user_id: int, transaction_id: int) -> None:
    """Delete a transaction owned by user_id and recalculate budget alerts."""
    transaction = _get_owned_transaction(db, user_id, transaction_id)
    tx_date = transaction.transaction_date
    tx_type = transaction.type
    db.delete(transaction)
    db.commit()
    if tx_type == "expense":
        evaluate_budget_alerts(db, user_id, target_dates=[tx_date])
