"""Budget ORM model matching the PostgreSQL budgets table."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import TYPE_CHECKING, Optional

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    Integer,
    Numeric,
    String,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.category import Category
    from app.models.notification import Notification
    from app.models.user import User


class Budget(Base):
    """Represents a spending budget for a user and category."""

    __tablename__ = "budgets"
    __table_args__ = (
        CheckConstraint("amount > 0", name="chk_budgets_amount"),
        CheckConstraint(
            "period IN ('weekly', 'monthly', 'yearly')", name="chk_budgets_period"
        ),
        CheckConstraint(
            "alert_threshold > 0 AND alert_threshold <= 100",
            name="chk_budgets_alert_threshold",
        ),
        CheckConstraint(
            "end_date IS NULL OR end_date >= start_date",
            name="chk_budgets_date_range",
        ),
        Index("idx_budgets_user_id", "user_id"),
        Index("idx_budgets_category_id", "category_id"),
        Index("idx_budgets_user_active", "user_id", "is_active"),
    )

    id: Mapped[int] = mapped_column(
        BigInteger().with_variant(Integer, "sqlite"),
        Identity(always=True),
        primary_key=True,
    )
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    category_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("categories.id", ondelete="CASCADE"), nullable=False
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    period: Mapped[str] = mapped_column(
        String(20), nullable=False, default="monthly", server_default=text("'monthly'")
    )
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    alert_threshold: Mapped[Decimal] = mapped_column(
        Numeric(5, 2),
        nullable=False,
        default=Decimal("80.00"),
        server_default=text("80.00"),
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("true")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    user: Mapped["User"] = relationship(back_populates="budgets")
    category: Mapped["Category"] = relationship(back_populates="budgets")
    notifications: Mapped[list["Notification"]] = relationship(back_populates="budget")
