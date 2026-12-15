"""Pydantic schemas for dashboard summary and breakdown responses."""

from decimal import Decimal
from typing import Optional
from pydantic import BaseModel

from app.schemas.transaction import TransactionResponse


class CategoryBreakdownItem(BaseModel):
    """Aggregated expense total and share for a single category."""

    category_id: Optional[int] = None
    category_name: str
    color: Optional[str] = None
    total: Decimal
    percentage: Decimal


class DashboardSummaryResponse(BaseModel):
    """Monthly financial summary for the authenticated user."""

    month: str
    total_income: Decimal
    total_expense: Decimal
    net_savings: Decimal
    category_breakdown: list[CategoryBreakdownItem]
    recent_transactions: list[TransactionResponse]
