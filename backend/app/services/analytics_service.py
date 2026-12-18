"""Budget utilization and dashboard aggregation services."""

import calendar
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models.budget import Budget
from app.models.category import Category
from app.models.transaction import Transaction
from app.schemas.budget import BudgetCreate, BudgetResponse, BudgetUpdate
from app.schemas.dashboard import CategoryBreakdownItem, DashboardSummaryResponse
from app.schemas.transaction import TransactionResponse
from app.services.category_service import get_accessible_category
from app.services.notification_service import evaluate_budget_alerts

TWO_PLACES = Decimal("0.01")
ZERO = Decimal("0.00")
HUNDRED = Decimal("100.00")


def _to_decimal(value: object) -> Decimal:
    """Convert numeric database aggregate output into a 2-decimal-place Decimal."""
    if value is None:
        return ZERO
    dec = value if isinstance(value, Decimal) else Decimal(str(value))
    return dec.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def _get_budget_window(budget: Budget, today: Optional[date] = None) -> tuple[date, date]:
    """Compute the active date window [start, end] for a budget period."""
    if budget.end_date is not None:
        return budget.start_date, budget.end_date

    ref_date = max(today or date.today(), budget.start_date)

    if budget.period == "weekly":
        week_start = ref_date - timedelta(days=ref_date.weekday())
        week_end = week_start + timedelta(days=6)
        return max(week_start, budget.start_date), week_end

    if budget.period == "yearly":
        year_start = date(ref_date.year, 1, 1)
        year_end = date(ref_date.year, 12, 31)
        return max(year_start, budget.start_date), year_end

    # Default: monthly
    month_start = ref_date.replace(day=1)
    month_end = date(
        ref_date.year,
        ref_date.month,
        calendar.monthrange(ref_date.year, ref_date.month)[1],
    )
    return max(month_start, budget.start_date), month_end


def _build_budget_response(
    db: Session,
    budget: Budget,
    *,
    category_name: Optional[str] = None,
) -> BudgetResponse:
    """Compute spent, remaining, and percentage metrics for a single budget."""
    window_start, window_end = _get_budget_window(budget)

    spent_raw = (
        db.query(func.coalesce(func.sum(Transaction.amount), 0))
        .filter(
            Transaction.user_id == budget.user_id,
            Transaction.type == "expense",
            Transaction.category_id == budget.category_id,
            Transaction.transaction_date >= window_start,
            Transaction.transaction_date <= window_end,
        )
        .scalar()
    )

    budget_amount = _to_decimal(budget.amount)
    spent_amount = _to_decimal(spent_raw)
    remaining_amount = (budget_amount - spent_amount).quantize(
        TWO_PLACES, rounding=ROUND_HALF_UP
    )
    percentage_used = (
        ((spent_amount / budget_amount) * HUNDRED).quantize(
            TWO_PLACES, rounding=ROUND_HALF_UP
        )
        if budget_amount > ZERO
        else ZERO
    )

    resolved_category_name = category_name
    if resolved_category_name is None and budget.category is not None:
        resolved_category_name = budget.category.name

    return BudgetResponse(
        id=budget.id,
        user_id=budget.user_id,
        category_id=budget.category_id,
        category_name=resolved_category_name,
        amount=budget_amount,
        period=budget.period,
        start_date=budget.start_date,
        end_date=budget.end_date,
        alert_threshold=_to_decimal(budget.alert_threshold),
        is_active=budget.is_active,
        spent_amount=spent_amount,
        remaining_amount=remaining_amount,
        percentage_used=percentage_used,
        created_at=budget.created_at,
        updated_at=budget.updated_at,
    )


def create_budget(
    db: Session, user_id: int, payload: BudgetCreate
) -> BudgetResponse:
    """Create an active spending budget for user_id and compute initial utilization."""
    category = get_accessible_category(
        db,
        category_id=payload.category_id,
        user_id=user_id,
        expected_type="expense",
    )

    budget = Budget(
        user_id=user_id,
        category_id=payload.category_id,
        amount=payload.amount.quantize(TWO_PLACES),
        period=payload.period,
        start_date=payload.start_date,
        end_date=payload.end_date,
        alert_threshold=payload.alert_threshold.quantize(TWO_PLACES),
        is_active=True,
    )
    db.add(budget)
    db.commit()
    db.refresh(budget)

    evaluate_budget_alerts(
        db,
        user_id,
        target_dates=[max(date.today(), budget.start_date)],
        budget_ids=[budget.id],
    )

    return _build_budget_response(db, budget, category_name=category.name)


def update_budget(
    db: Session,
    user_id: int,
    budget_id: int,
    payload: BudgetUpdate,
) -> BudgetResponse:
    """Update an existing budget's amount, period, dates, or alert threshold."""
    budget = (
        db.query(Budget)
        .options(joinedload(Budget.category))
        .filter(Budget.id == budget_id, Budget.user_id == user_id)
        .first()
    )
    if budget is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Budget not found",
        )

    fields_set = payload.model_fields_set
    effective_start = (
        payload.start_date
        if "start_date" in fields_set and payload.start_date is not None
        else budget.start_date
    )
    effective_end = payload.end_date if "end_date" in fields_set else budget.end_date
    if effective_end is not None and effective_end < effective_start:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="end_date must be greater than or equal to start_date",
        )

    if "amount" in fields_set and payload.amount is not None:
        budget.amount = payload.amount.quantize(TWO_PLACES)
    if "period" in fields_set and payload.period is not None:
        budget.period = payload.period
    if "start_date" in fields_set and payload.start_date is not None:
        budget.start_date = payload.start_date
    if "end_date" in fields_set:
        budget.end_date = payload.end_date
    if "alert_threshold" in fields_set and payload.alert_threshold is not None:
        budget.alert_threshold = payload.alert_threshold.quantize(TWO_PLACES)
    if "is_active" in fields_set and payload.is_active is not None:
        budget.is_active = payload.is_active

    db.commit()
    db.refresh(budget)

    if budget.is_active:
        evaluate_budget_alerts(
            db,
            user_id,
            target_dates=[max(date.today(), budget.start_date)],
            budget_ids=[budget.id],
        )

    return _build_budget_response(db, budget)


def delete_budget(db: Session, user_id: int, budget_id: int) -> None:
    """Delete a spending budget owned by user_id."""
    budget = (
        db.query(Budget)
        .filter(Budget.id == budget_id, Budget.user_id == user_id)
        .first()
    )
    if budget is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Budget not found",
        )
    db.delete(budget)
    db.commit()


def list_active_budgets(db: Session, user_id: int) -> list[BudgetResponse]:
    """List active budgets for user_id with real-time utilization metrics."""
    budgets = (
        db.query(Budget)
        .options(joinedload(Budget.category))
        .filter(Budget.user_id == user_id, Budget.is_active.is_(True))
        .order_by(Budget.start_date.desc(), Budget.id.desc())
        .all()
    )
    return [_build_budget_response(db, budget) for budget in budgets]


def get_dashboard_summary(
    db: Session,
    user_id: int,
    month: Optional[str] = None,
) -> DashboardSummaryResponse:
    """Aggregate monthly income, expense, net savings, category breakdown, and recent activity."""
    month_str = month or date.today().strftime("%Y-%m")
    year_str, month_num_str = month_str.split("-")
    year, month_num = int(year_str), int(month_num_str)

    month_start = date(year, month_num, 1)
    month_end = date(year, month_num, calendar.monthrange(year, month_num)[1])

    type_totals = (
        db.query(Transaction.type, func.coalesce(func.sum(Transaction.amount), 0))
        .filter(
            Transaction.user_id == user_id,
            Transaction.transaction_date >= month_start,
            Transaction.transaction_date <= month_end,
        )
        .group_by(Transaction.type)
        .all()
    )

    totals_by_type = {tx_type: _to_decimal(total) for tx_type, total in type_totals}
    total_income = totals_by_type.get("income", ZERO)
    total_expense = totals_by_type.get("expense", ZERO)
    net_savings = (total_income - total_expense).quantize(
        TWO_PLACES, rounding=ROUND_HALF_UP
    )

    breakdown_rows = (
        db.query(
            Transaction.category_id,
            Category.name,
            Category.color,
            func.coalesce(func.sum(Transaction.amount), 0).label("total"),
        )
        .outerjoin(Category, Transaction.category_id == Category.id)
        .filter(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            Transaction.transaction_date >= month_start,
            Transaction.transaction_date <= month_end,
        )
        .group_by(Transaction.category_id, Category.name, Category.color)
        .all()
    )

    category_breakdown: list[CategoryBreakdownItem] = []
    for cat_id, cat_name, cat_color, raw_total in breakdown_rows:
        cat_total = _to_decimal(raw_total)
        percentage = (
            ((cat_total / total_expense) * HUNDRED).quantize(
                TWO_PLACES, rounding=ROUND_HALF_UP
            )
            if total_expense > ZERO
            else ZERO
        )
        category_breakdown.append(
            CategoryBreakdownItem(
                category_id=cat_id,
                category_name=cat_name if cat_id is not None and cat_name else "Uncategorized",
                color=cat_color,
                total=cat_total,
                percentage=percentage,
            )
        )

    category_breakdown.sort(
        key=lambda item: (-item.total, item.category_name.lower())
    )

    recent_rows = (
        db.query(Transaction)
        .filter(
            Transaction.user_id == user_id,
            Transaction.transaction_date >= month_start,
            Transaction.transaction_date <= month_end,
        )
        .order_by(Transaction.transaction_date.desc(), Transaction.id.desc())
        .limit(5)
        .all()
    )
    recent_transactions = [
        TransactionResponse.model_validate(tx) for tx in recent_rows
    ]

    return DashboardSummaryResponse(
        month=month_str,
        total_income=total_income,
        total_expense=total_expense,
        net_savings=net_savings,
        category_breakdown=category_breakdown,
        recent_transactions=recent_transactions,
    )
