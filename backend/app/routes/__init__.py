"""API route modules."""

from app.routes.auth import router as auth_router
from app.routes.budgets import router as budgets_router
from app.routes.categories import router as categories_router
from app.routes.chat import router as chat_router
from app.routes.dashboard import router as dashboard_router
from app.routes.ml import router as ml_router
from app.routes.notifications import router as notifications_router
from app.routes.transactions import router as transactions_router

__all__ = [
    "auth_router",
    "categories_router",
    "transactions_router",
    "budgets_router",
    "dashboard_router",
    "ml_router",
    "chat_router",
    "notifications_router",
]
