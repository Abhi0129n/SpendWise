"""Business logic and domain services."""

from app.services.analytics_service import (
    create_budget,
    delete_budget,
    get_dashboard_summary,
    list_active_budgets,
    update_budget,
)
from app.services.anomaly_service import detect_spending_anomalies
from app.services.category_service import (
    create_user_category,
    delete_user_category,
    get_accessible_category,
    list_categories_for_user,
    seed_default_categories,
)
from app.services.chat_service import generate_chat_reply
from app.services.ml_service import (
    categorize_transaction,
    get_categorizer_model,
    predict_category,
)
from app.services.notification_service import (
    clear_all_notifications,
    delete_notification,
    evaluate_budget_alerts,
    get_or_create_preferences,
    list_notifications,
    mark_all_notifications_read,
    mark_notification_read,
    remove_push_subscription,
    save_push_subscription,
    send_test_push_notification,
    update_preferences,
)
from app.services.transaction_service import (
    create_transaction,
    delete_transaction,
    get_transaction,
    list_transactions,
    update_transaction,
)

__all__ = [
    "seed_default_categories",
    "list_categories_for_user",
    "create_user_category",
    "delete_user_category",
    "get_accessible_category",
    "create_transaction",
    "list_transactions",
    "get_transaction",
    "update_transaction",
    "delete_transaction",
    "create_budget",
    "update_budget",
    "delete_budget",
    "list_active_budgets",
    "get_dashboard_summary",
    "categorize_transaction",
    "predict_category",
    "get_categorizer_model",
    "detect_spending_anomalies",
    "generate_chat_reply",
    "evaluate_budget_alerts",
    "get_or_create_preferences",
    "update_preferences",
    "list_notifications",
    "mark_notification_read",
    "mark_all_notifications_read",
    "delete_notification",
    "clear_all_notifications",
    "save_push_subscription",
    "remove_push_subscription",
    "send_test_push_notification",
]
