"""Pydantic schemas for budget creation and utilization responses."""

from datetime import date, datetime
from decimal import Decimal
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, model_validator

BudgetPeriod = Literal["weekly", "monthly", "yearly"]


class BudgetCreate(BaseModel):
    """Request payload for creating a category spending budget."""

    category_id: int = Field(..., gt=0)
    amount: Decimal = Field(..., gt=Decimal("0"), max_digits=12, decimal_places=2)
    period: BudgetPeriod = "monthly"
    start_date: date
    end_date: Optional[date] = None
    alert_threshold: Decimal = Field(
        default=Decimal("80.00"),
        gt=Decimal("0"),
        le=Decimal("100.00"),
        max_digits=5,
        decimal_places=2,
    )

    @model_validator(mode="after")
    def validate_date_range(self) -> "BudgetCreate":
        """Ensure end_date is not earlier than start_date when provided."""
        if self.end_date is not None and self.end_date < self.start_date:
            raise ValueError("end_date must be greater than or equal to start_date")
        return self


class BudgetUpdate(BaseModel):
    """Request payload for updating an existing spending budget."""

    amount: Optional[Decimal] = Field(
        default=None, gt=Decimal("0"), max_digits=12, decimal_places=2
    )
    period: Optional[BudgetPeriod] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    alert_threshold: Optional[Decimal] = Field(
        default=None,
        gt=Decimal("0"),
        le=Decimal("100.00"),
        max_digits=5,
        decimal_places=2,
    )
    is_active: Optional[bool] = None

    @model_validator(mode="after")
    def validate_date_range(self) -> "BudgetUpdate":
        """Ensure end_date is not earlier than start_date when both are provided."""
        if (
            self.start_date is not None
            and self.end_date is not None
            and self.end_date < self.start_date
        ):
            raise ValueError("end_date must be greater than or equal to start_date")
        return self


class BudgetResponse(BaseModel):
    """Budget details paired with computed utilization metrics."""

    id: int
    user_id: int
    category_id: int
    category_name: Optional[str] = None
    amount: Decimal
    period: BudgetPeriod
    start_date: date
    end_date: Optional[date] = None
    alert_threshold: Decimal
    is_active: bool
    spent_amount: Decimal
    remaining_amount: Decimal
    percentage_used: Decimal
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
