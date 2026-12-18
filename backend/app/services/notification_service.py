"""Real-time budget threshold monitoring, notification persistence, and Web Push delivery."""

from __future__ import annotations

import calendar
from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
import json
import logging
from typing import Iterable, Optional

from fastapi import HTTPException, status
from pywebpush import WebPushException, webpush
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.models.budget import Budget
from app.models.category import Category
from app.models.notification import Notification
from app.models.notification_alert import (
    BudgetAlertState,
    NotificationDetail,
    NotificationPreference,
    PushSubscription,
)
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.notification import (
    NotificationPreferenceUpdate,
    NotificationResponse,
    PushDeliverySummary,
    PushSubscriptionCreate,
)

logger = logging.getLogger(__name__)

TWO_PLACES = Decimal("0.01")
ZERO = Decimal("0.00")
HUNDRED = Decimal("100.00")


def _to_decimal(value: object) -> Decimal:
    """Convert numeric database aggregate output into a 2-decimal-place Decimal."""
    if value is None:
        return ZERO
    dec = value if isinstance(value, Decimal) else Decimal(str(value))
    return dec.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def format_currency_amount(amount: Decimal, currency: str = "INR") -> str:
    """Format currency cleanly using Indian grouping for INR (e.g., ₹10,000 or ₹1,25,000.50)."""
    dec = _to_decimal(amount)
    negative = dec < ZERO
    abs_dec = abs(dec)

    symbol = "₹" if (currency or "INR").upper() == "INR" else f"{currency.upper()} "
    int_part, frac_part = f"{abs_dec:.2f}".split(".")

    if (currency or "INR").upper() == "INR" and len(int_part) > 3:
        last_three = int_part[-3:]
        rest = int_part[:-3]
        groups: list[str] = []
        while len(rest) > 2:
            groups.append(rest[-2:])
            rest = rest[:-2]
        if rest:
            groups.append(rest)
        formatted_int = ",".join(reversed(groups)) + "," + last_three
    else:
        formatted_int = f"{int(int_part):,}"

    formatted = (
        f"{symbol}{formatted_int}"
        if frac_part == "00"
        else f"{symbol}{formatted_int}.{frac_part}"
    )
    return f"-{formatted}" if negative else formatted


def get_or_create_preferences(db: Session, user_id: int) -> NotificationPreference:
    """Fetch user's notification preferences, creating default settings if absent."""
    pref = (
        db.query(NotificationPreference)
        .filter(NotificationPreference.user_id == user_id)
        .first()
    )
    if pref is None:
        pref = NotificationPreference(user_id=user_id)
        db.add(pref)
        db.commit()
        db.refresh(pref)
    return pref


def update_preferences(
    db: Session,
    user_id: int,
    payload: NotificationPreferenceUpdate,
) -> NotificationPreference:
    """Update notification preferences and re-evaluate monthly/category thresholds."""
    pref = get_or_create_preferences(db, user_id)
    fields_set = payload.model_fields_set

    for field in (
        "notifications_enabled",
        "in_app_enabled",
        "push_enabled",
        "category_alerts_enabled",
        "monthly_alerts_enabled",
        "warning_enabled",
        "reached_enabled",
        "exceeded_enabled",
    ):
        if field in fields_set:
            val = getattr(payload, field)
            if val is not None:
                setattr(pref, field, val)

    if "warning_threshold" in fields_set and payload.warning_threshold is not None:
        pref.warning_threshold = payload.warning_threshold.quantize(TWO_PLACES)

    if "monthly_budget_amount" in fields_set:
        pref.monthly_budget_amount = (
            payload.monthly_budget_amount.quantize(TWO_PLACES)
            if payload.monthly_budget_amount is not None
            else None
        )

    db.commit()
    db.refresh(pref)

    if "monthly_budget_amount" in fields_set or "warning_threshold" in fields_set:
        evaluate_budget_alerts(db, user_id, target_dates=[date.today()])

    return pref


def _get_or_create_alert_state(
    db: Session,
    *,
    user_id: int,
    scope_key: str,
    budget_id: Optional[int],
    category_id: Optional[int],
) -> BudgetAlertState:
    """Retrieve or initialize the threshold state tracker for a budget scope."""
    state = (
        db.query(BudgetAlertState)
        .filter(
            BudgetAlertState.user_id == user_id,
            BudgetAlertState.scope_key == scope_key,
        )
        .first()
    )
    if state is None:
        state = BudgetAlertState(
            user_id=user_id,
            scope_key=scope_key,
            budget_id=budget_id,
            category_id=category_id,
        )
        db.add(state)
        db.flush()
    else:
        state.budget_id = budget_id
        state.category_id = category_id
    return state


def _get_window_for_budget(budget: Budget, ref_date: date) -> tuple[date, date]:
    """Compute the [start, end] date window containing ref_date (or current period)."""
    from app.services.analytics_service import _get_budget_window

    return _get_budget_window(budget, today=ref_date)


def _persist_notification(
    db: Session,
    *,
    user_id: int,
    budget_id: Optional[int],
    category_id: Optional[int],
    category_name: Optional[str],
    notif_type: str,
    title: str,
    message: str,
    spent_amount: Decimal,
    budget_amount: Decimal,
    threshold_percentage: Decimal,
) -> Notification:
    """Create a persistent Notification plus its structured NotificationDetail row."""
    notif = Notification(
        user_id=user_id,
        budget_id=budget_id,
        type=notif_type,
        title=title[:150],
        message=message,
        is_read=False,
    )
    db.add(notif)
    db.flush()

    detail = NotificationDetail(
        notification_id=notif.id,
        category_id=category_id,
        category_name=category_name,
        spent_amount=_to_decimal(spent_amount),
        budget_amount=_to_decimal(budget_amount),
        threshold_percentage=_to_decimal(threshold_percentage),
    )
    db.add(detail)
    db.flush()
    return notif


def _evaluate_single_scope(
    db: Session,
    *,
    user_id: int,
    currency: str,
    prefs: NotificationPreference,
    scope_key: str,
    scope_kind: str,  # "category" | "monthly"
    budget_id: Optional[int],
    category_id: Optional[int],
    category_name: Optional[str],
    spent: Decimal,
    budget_amount: Decimal,
    warn_threshold_pct: Decimal,
) -> Optional[Notification]:
    """Evaluate threshold state transitions for one budget scope and emit at most 1 alert."""
    if budget_amount <= ZERO:
        return None

    state = _get_or_create_alert_state(
        db,
        user_id=user_id,
        scope_key=scope_key,
        budget_id=budget_id,
        category_id=category_id,
    )

    percentage = ((spent / budget_amount) * HUNDRED).quantize(
        TWO_PLACES, rounding=ROUND_HALF_UP
    )
    state.last_spent = _to_decimal(spent)
    state.last_budget_amount = _to_decimal(budget_amount)

    # Re-arm flags whenever spending falls back below a threshold (or budget increases)
    if percentage < warn_threshold_pct:
        state.warning_triggered = False
    if percentage < HUNDRED:
        state.reached_triggered = False
    if percentage <= HUNDRED:
        state.exceeded_triggered = False

    # Check if alerts are allowed for this user and scope
    scope_enabled = (
        prefs.category_alerts_enabled
        if scope_kind == "category"
        else prefs.monthly_alerts_enabled
    )

    spent_fmt = format_currency_amount(spent, currency)
    budget_fmt = format_currency_amount(budget_amount, currency)
    remaining_fmt = format_currency_amount(max(ZERO, budget_amount - spent), currency)
    pct_display = int(percentage) if percentage == int(percentage) else float(percentage)
    warn_display = (
        int(warn_threshold_pct)
        if warn_threshold_pct == int(warn_threshold_pct)
        else float(warn_threshold_pct)
    )

    emitted: Optional[Notification] = None

    # Tier 3: Exceeded (> 100%)
    if percentage > HUNDRED:
        if not state.exceeded_triggered:
            state.exceeded_triggered = True
            state.reached_triggered = True
            state.warning_triggered = True
            if prefs.notifications_enabled and scope_enabled and prefs.exceeded_enabled:
                if scope_kind == "category":
                    cat_label = category_name or "Category"
                    notif_type = "category_budget_exceeded"
                    title = f"SpendWise – {cat_label} Budget Exceeded!"
                    message = (
                        f"You have exceeded your {cat_label} budget. "
                        f"Budget: {budget_fmt}. Spent: {spent_fmt}."
                    )
                else:
                    notif_type = "budget_exceeded"
                    title = "SpendWise – Monthly Budget Exceeded!"
                    message = (
                        f"You have exceeded your monthly spending budget. "
                        f"Budget: {budget_fmt}. Current spending: {spent_fmt}."
                    )
                emitted = _persist_notification(
                    db,
                    user_id=user_id,
                    budget_id=budget_id,
                    category_id=category_id,
                    category_name=category_name,
                    notif_type=notif_type,
                    title=title,
                    message=message,
                    spent_amount=spent,
                    budget_amount=budget_amount,
                    threshold_percentage=percentage,
                )

    # Tier 2: Reached (== 100%)
    elif percentage == HUNDRED:
        if not state.reached_triggered:
            state.reached_triggered = True
            state.warning_triggered = True
            if prefs.notifications_enabled and scope_enabled and prefs.reached_enabled:
                if scope_kind == "category":
                    cat_label = category_name or "Category"
                    notif_type = "category_budget_reached"
                    title = f"SpendWise – {cat_label} Budget Alert"
                    message = (
                        f"You have reached your {cat_label} budget of {budget_fmt}. "
                        f"Current spending: {spent_fmt}."
                    )
                else:
                    notif_type = "budget_reached"
                    title = "SpendWise – Monthly Budget Reached"
                    message = (
                        f"You have reached 100% of your monthly budget of {budget_fmt}. "
                        f"Current spending: {spent_fmt}."
                    )
                emitted = _persist_notification(
                    db,
                    user_id=user_id,
                    budget_id=budget_id,
                    category_id=category_id,
                    category_name=category_name,
                    notif_type=notif_type,
                    title=title,
                    message=message,
                    spent_amount=spent,
                    budget_amount=budget_amount,
                    threshold_percentage=percentage,
                )

    # Tier 1: Warning (warn_threshold <= percentage < 100)
    elif warn_threshold_pct < HUNDRED and percentage >= warn_threshold_pct:
        if not state.warning_triggered:
            state.warning_triggered = True
            if prefs.notifications_enabled and scope_enabled and prefs.warning_enabled:
                if scope_kind == "category":
                    cat_label = category_name or "Category"
                    notif_type = "category_budget_warning"
                    title = f"SpendWise – {cat_label} Budget Alert"
                    message = (
                        f"You have used {pct_display}% of your {cat_label} budget "
                        f"({spent_fmt} out of {budget_fmt}). Remaining: {remaining_fmt}."
                    )
                else:
                    notif_type = "budget_warning"
                    title = "SpendWise – Budget Alert"
                    message = (
                        f"You have used {pct_display}% of your monthly budget "
                        f"(threshold: {warn_display}%). Your spending is {spent_fmt} out of {budget_fmt}."
                    )
                emitted = _persist_notification(
                    db,
                    user_id=user_id,
                    budget_id=budget_id,
                    category_id=category_id,
                    category_name=category_name,
                    notif_type=notif_type,
                    title=title,
                    message=message,
                    spent_amount=spent,
                    budget_amount=budget_amount,
                    threshold_percentage=percentage,
                )

    return emitted


def _send_web_push_for_notifications(
    db: Session,
    user_id: int,
    notifications: Iterable[Notification],
) -> PushDeliverySummary:
    """Deliver Web Push notifications to all active subscriptions of user_id."""
    notif_list = list(notifications)
    push_configured = bool(settings.VAPID_PUBLIC_KEY and settings.VAPID_PRIVATE_KEY)

    if not notif_list or not push_configured:
        return PushDeliverySummary(
            sent=0,
            failed=0,
            deactivated=0,
            push_configured=push_configured,
            detail=None if push_configured else "VAPID keys not configured on server.",
        )

    subscriptions = (
        db.query(PushSubscription)
        .filter(
            PushSubscription.user_id == user_id,
            PushSubscription.is_active.is_(True),
        )
        .all()
    )
    if not subscriptions:
        return PushDeliverySummary(
            sent=0,
            failed=0,
            deactivated=0,
            push_configured=True,
            detail="No active push subscriptions for user.",
        )

    sent = 0
    failed = 0
    deactivated = 0

    for notif in notif_list:
        detail = notif.detail
        payload_data = {
            "title": notif.title,
            "body": notif.message,
            "type": notif.type,
            "category": detail.category_name if detail else None,
            "budget_id": notif.budget_id,
            "spent": str(detail.spent_amount) if detail and detail.spent_amount is not None else None,
            "budget": str(detail.budget_amount) if detail and detail.budget_amount is not None else None,
            "url": "/budgets",
            "tag": f"spendwise-{notif.type}-{notif.budget_id or 'monthly'}",
        }
        payload_json = json.dumps(payload_data)

        for sub in subscriptions:
            if not sub.is_active:
                continue
            try:
                webpush(
                    subscription_info={
                        "endpoint": sub.endpoint,
                        "keys": {
                            "p256dh": sub.p256dh,
                            "auth": sub.auth,
                        },
                    },
                    data=payload_json,
                    vapid_private_key=settings.VAPID_PRIVATE_KEY,
                    vapid_claims={"sub": settings.VAPID_CLAIMS_EMAIL},
                    timeout=5,
                )
                sent += 1
            except WebPushException as exc:
                status_code = getattr(getattr(exc, "response", None), "status_code", None)
                if status_code in (404, 410):
                    sub.is_active = False
                    deactivated += 1
                else:
                    failed += 1
                logger.warning(
                    "Web Push delivery failed for user %s sub %s (status=%s): %s",
                    user_id,
                    sub.id,
                    status_code,
                    exc,
                )
            except Exception as exc:  # pragma: no cover - network/crypto defensive guard
                failed += 1
                logger.warning(
                    "Unexpected Web Push error for user %s sub %s: %s",
                    user_id,
                    sub.id,
                    exc,
                )

    if deactivated:
        db.commit()

    return PushDeliverySummary(
        sent=sent,
        failed=failed,
        deactivated=deactivated,
        push_configured=True,
    )


def evaluate_budget_alerts(
    db: Session,
    user_id: int,
    *,
    target_dates: Optional[list[date]] = None,
    budget_ids: Optional[list[int]] = None,
) -> list[Notification]:
    """Recalculate affected category & monthly budgets and emit threshold notifications."""
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        return []

    prefs = get_or_create_preferences(db, user_id)
    currency = user.currency or "INR"
    dates_to_check = sorted({d for d in (target_dates or [date.today()]) if d is not None})

    created_notifications: list[Notification] = []

    # 1. Evaluate category budgets
    budget_query = (
        db.query(Budget)
        .options(joinedload(Budget.category))
        .filter(Budget.user_id == user_id, Budget.is_active.is_(True))
    )
    if budget_ids:
        budget_query = budget_query.filter(Budget.id.in_(budget_ids))

    active_budgets = budget_query.all()
    evaluated_budget_windows: set[tuple[int, date, date]] = set()

    for budget in active_budgets:
        candidate_dates = dates_to_check if not budget_ids else [max(date.today(), budget.start_date)]
        for ref_date in candidate_dates:
            window_start, window_end = _get_window_for_budget(budget, ref_date)
            if ref_date < window_start or ref_date > window_end:
                continue

            win_key = (budget.id, window_start, window_end)
            if win_key in evaluated_budget_windows:
                continue
            evaluated_budget_windows.add(win_key)

            spent_raw = (
                db.query(func.coalesce(func.sum(Transaction.amount), 0))
                .filter(
                    Transaction.user_id == user_id,
                    Transaction.type == "expense",
                    Transaction.category_id == budget.category_id,
                    Transaction.transaction_date >= window_start,
                    Transaction.transaction_date <= window_end,
                )
                .scalar()
            )
            spent = _to_decimal(spent_raw)
            cat_name = budget.category.name if budget.category else None
            if cat_name is None:
                cat = db.query(Category).filter(Category.id == budget.category_id).first()
                cat_name = cat.name if cat else "Category"

            notif = _evaluate_single_scope(
                db,
                user_id=user_id,
                currency=currency,
                prefs=prefs,
                scope_key=f"budget:{budget.id}:{window_start.isoformat()}",
                scope_kind="category",
                budget_id=budget.id,
                category_id=budget.category_id,
                category_name=cat_name,
                spent=spent,
                budget_amount=_to_decimal(budget.amount),
                warn_threshold_pct=_to_decimal(budget.alert_threshold),
            )
            if notif is not None:
                created_notifications.append(notif)

    # 2. Evaluate overall monthly budget (if configured in preferences)
    if prefs.monthly_budget_amount is not None and _to_decimal(prefs.monthly_budget_amount) > ZERO:
        checked_months: set[tuple[int, int]] = set()
        for ref_date in dates_to_check:
            ym = (ref_date.year, ref_date.month)
            if ym in checked_months:
                continue
            checked_months.add(ym)

            month_start = date(ref_date.year, ref_date.month, 1)
            month_end = date(
                ref_date.year,
                ref_date.month,
                calendar.monthrange(ref_date.year, ref_date.month)[1],
            )
            monthly_spent_raw = (
                db.query(func.coalesce(func.sum(Transaction.amount), 0))
                .filter(
                    Transaction.user_id == user_id,
                    Transaction.type == "expense",
                    Transaction.transaction_date >= month_start,
                    Transaction.transaction_date <= month_end,
                )
                .scalar()
            )
            monthly_spent = _to_decimal(monthly_spent_raw)

            notif = _evaluate_single_scope(
                db,
                user_id=user_id,
                currency=currency,
                prefs=prefs,
                scope_key=f"monthly:{ref_date.strftime('%Y-%m')}",
                scope_kind="monthly",
                budget_id=None,
                category_id=None,
                category_name="Monthly Budget",
                spent=monthly_spent,
                budget_amount=_to_decimal(prefs.monthly_budget_amount),
                warn_threshold_pct=_to_decimal(prefs.warning_threshold),
            )
            if notif is not None:
                created_notifications.append(notif)

    db.commit()
    for notif in created_notifications:
        db.refresh(notif)

    if created_notifications and prefs.notifications_enabled and prefs.push_enabled:
        _send_web_push_for_notifications(db, user_id, created_notifications)

    return created_notifications


def _serialize_notification(notif: Notification) -> NotificationResponse:
    """Convert Notification ORM entity + optional detail into NotificationResponse."""
    detail = notif.detail
    category_id = detail.category_id if detail else None
    category_name = detail.category_name if detail else None

    if category_name is None and notif.budget is not None:
        category_id = notif.budget.category_id
        if notif.budget.category is not None:
            category_name = notif.budget.category.name

    return NotificationResponse(
        id=notif.id,
        user_id=notif.user_id,
        budget_id=notif.budget_id,
        category_id=category_id,
        category_name=category_name,
        type=notif.type,
        title=notif.title,
        message=notif.message,
        spent_amount=detail.spent_amount if detail else None,
        budget_amount=detail.budget_amount if detail else None,
        threshold_percentage=detail.threshold_percentage if detail else None,
        is_read=notif.is_read,
        read_at=notif.read_at,
        created_at=notif.created_at,
    )


def list_notifications(
    db: Session,
    user_id: int,
    *,
    unread_only: bool = False,
    limit: int = 50,
) -> list[NotificationResponse]:
    """List persistent notifications for user_id ordered newest-first."""
    query = (
        db.query(Notification)
        .options(
            joinedload(Notification.detail),
            joinedload(Notification.budget).joinedload(Budget.category),
        )
        .filter(Notification.user_id == user_id)
    )
    if unread_only:
        query = query.filter(Notification.is_read.is_(False))

    rows = (
        query.order_by(Notification.created_at.desc(), Notification.id.desc())
        .limit(limit)
        .all()
    )
    return [_serialize_notification(row) for row in rows]


def mark_notification_read(
    db: Session, user_id: int, notification_id: int
) -> NotificationResponse:
    """Mark a single user-owned notification as read."""
    notif = (
        db.query(Notification)
        .options(joinedload(Notification.detail))
        .filter(
            Notification.id == notification_id,
            Notification.user_id == user_id,
        )
        .first()
    )
    if notif is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found",
        )

    if not notif.is_read:
        notif.is_read = True
        notif.read_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(notif)

    return _serialize_notification(notif)


def mark_all_notifications_read(db: Session, user_id: int) -> int:
    """Mark all unread notifications for user_id as read."""
    now = datetime.now(timezone.utc)
    updated = (
        db.query(Notification)
        .filter(Notification.user_id == user_id, Notification.is_read.is_(False))
        .update({"is_read": True, "read_at": now}, synchronize_session=False)
    )
    db.commit()
    return int(updated or 0)


def delete_notification(db: Session, user_id: int, notification_id: int) -> None:
    """Delete a single notification owned by user_id."""
    notif = (
        db.query(Notification)
        .filter(
            Notification.id == notification_id,
            Notification.user_id == user_id,
        )
        .first()
    )
    if notif is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found",
        )
    db.delete(notif)
    db.commit()


def clear_all_notifications(db: Session, user_id: int) -> int:
    """Clear all notifications owned by user_id."""
    deleted = (
        db.query(Notification)
        .filter(Notification.user_id == user_id)
        .delete(synchronize_session=False)
    )
    db.commit()
    return int(deleted or 0)


def save_push_subscription(
    db: Session, user_id: int, payload: PushSubscriptionCreate
) -> PushSubscription:
    """Save or reactivate a browser Web Push subscription for user_id."""
    sub = (
        db.query(PushSubscription)
        .filter(
            PushSubscription.user_id == user_id,
            PushSubscription.endpoint == payload.endpoint,
        )
        .first()
    )
    if sub is None:
        sub = PushSubscription(
            user_id=user_id,
            endpoint=payload.endpoint,
            p256dh=payload.keys.p256dh,
            auth=payload.keys.auth,
            user_agent=payload.user_agent,
            is_active=True,
        )
        db.add(sub)
    else:
        sub.p256dh = payload.keys.p256dh
        sub.auth = payload.keys.auth
        sub.user_agent = payload.user_agent
        sub.is_active = True

    db.commit()
    db.refresh(sub)
    return sub


def remove_push_subscription(db: Session, user_id: int, endpoint: str) -> None:
    """Deactivate/remove a browser push subscription endpoint owned by user_id."""
    (
        db.query(PushSubscription)
        .filter(
            PushSubscription.user_id == user_id,
            PushSubscription.endpoint == endpoint,
        )
        .delete(synchronize_session=False)
    )
    db.commit()


def send_test_push_notification(db: Session, user_id: int) -> PushDeliverySummary:
    """Send a test Web Push alert to user_id's active browser push subscriptions."""
    temp_notif = Notification(
        id=0,
        user_id=user_id,
        budget_id=None,
        type="budget_alert_test",
        title="SpendWise – Budget Alert Test",
        message="Real-time Web Push budget alerts are connected on this device.",
        is_read=False,
    )
    temp_notif.detail = NotificationDetail(
        category_name="Test Alert",
        spent_amount=Decimal("4000.00"),
        budget_amount=Decimal("5000.00"),
        threshold_percentage=Decimal("80.00"),
    )
    return _send_web_push_for_notifications(db, user_id, [temp_notif])
