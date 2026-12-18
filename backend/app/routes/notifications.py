"""API routes for budget notifications, user preferences, and Web Push subscriptions."""

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.notification import (
    NotificationPreferenceResponse,
    NotificationPreferenceUpdate,
    NotificationResponse,
    PushDeliverySummary,
    PushSubscriptionCreate,
    PushUnsubscribeRequest,
    VapidPublicKeyResponse,
)
from app.services.notification_service import (
    clear_all_notifications,
    delete_notification,
    get_or_create_preferences,
    list_notifications,
    mark_all_notifications_read,
    mark_notification_read,
    remove_push_subscription,
    save_push_subscription,
    send_test_push_notification,
    update_preferences,
)

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


@router.get("", response_model=list[NotificationResponse])
def get_user_notifications(
    unread_only: bool = Query(default=False),
    limit: int = Query(default=50, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[NotificationResponse]:
    """List persistent budget notifications for the authenticated user."""
    return list_notifications(
        db,
        current_user.id,
        unread_only=unread_only,
        limit=limit,
    )


@router.patch("/{notification_id}/read", response_model=NotificationResponse)
def mark_single_notification_read(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationResponse:
    """Mark a single user-owned notification as read."""
    return mark_notification_read(db, current_user.id, notification_id)


@router.post("/read-all")
def mark_all_user_notifications_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, int]:
    """Mark all unread notifications for the authenticated user as read."""
    updated = mark_all_notifications_read(db, current_user.id)
    return {"updated": updated}


@router.delete("/{notification_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_single_notification(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Clear a single notification owned by the authenticated user."""
    delete_notification(db, current_user.id, notification_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("", status_code=status.HTTP_200_OK)
def clear_user_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, int]:
    """Clear all notifications for the authenticated user."""
    deleted = clear_all_notifications(db, current_user.id)
    return {"deleted": deleted}


@router.get("/preferences", response_model=NotificationPreferenceResponse)
def get_notification_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationPreferenceResponse:
    """Retrieve the authenticated user's notification preferences."""
    return get_or_create_preferences(db, current_user.id)


@router.put("/preferences", response_model=NotificationPreferenceResponse)
def update_notification_preferences(
    payload: NotificationPreferenceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationPreferenceResponse:
    """Update notification preferences and re-evaluate monthly/category thresholds."""
    return update_preferences(db, current_user.id, payload)


@router.get("/push/vapid-public-key", response_model=VapidPublicKeyResponse)
def get_vapid_public_key(
    current_user: User = Depends(get_current_user),
) -> VapidPublicKeyResponse:
    """Expose the public VAPID key (never private keys) when configured on the server."""
    _ = current_user
    configured = bool(settings.VAPID_PUBLIC_KEY and settings.VAPID_PRIVATE_KEY)
    return VapidPublicKeyResponse(
        public_key=settings.VAPID_PUBLIC_KEY if configured else None,
        push_configured=configured,
    )


@router.post("/push/subscribe", status_code=status.HTTP_201_CREATED)
def register_push_subscription(
    payload: PushSubscriptionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    """Register or update a browser Web Push subscription for the authenticated user."""
    sub = save_push_subscription(db, current_user.id, payload)
    return {"id": sub.id, "is_active": sub.is_active}


@router.post("/push/unsubscribe", status_code=status.HTTP_200_OK)
def unregister_push_subscription(
    payload: PushUnsubscribeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Remove a browser Web Push subscription for the authenticated user."""
    remove_push_subscription(db, current_user.id, payload.endpoint)
    return {"status": "unsubscribed"}


@router.post("/push/test", response_model=PushDeliverySummary)
def send_push_test_alert(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PushDeliverySummary:
    """Send a test Web Push alert to the authenticated user's registered devices."""
    return send_test_push_notification(db, current_user.id)
