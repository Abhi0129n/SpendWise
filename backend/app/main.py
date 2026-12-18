"""Main entry point for the SpendWise FastAPI backend."""

from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import settings
from app.database import get_db
from app.models.notification_alert import (
    BudgetAlertState,
    NotificationDetail,
    NotificationPreference,
    PushSubscription,
)
from app.routes.auth import router as auth_router
from app.routes.budgets import router as budgets_router
from app.routes.categories import router as categories_router
from app.routes.chat import router as chat_router
from app.routes.dashboard import router as dashboard_router
from app.routes.ml import router as ml_router
from app.routes.notifications import router as notifications_router
from app.routes.transactions import router as transactions_router
from app.services.category_service import seed_default_categories

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(application: FastAPI):
    """Run startup initialization such as idempotent default category seeding."""
    db_provider = application.dependency_overrides.get(get_db, get_db)
    db_generator = db_provider()
    try:
        db = next(db_generator)
        bind = db.get_bind()
        for table in (
            NotificationPreference.__table__,
            BudgetAlertState.__table__,
            NotificationDetail.__table__,
            PushSubscription.__table__,
        ):
            table.create(bind=bind, checkfirst=True)
        seed_default_categories(db)
    except SQLAlchemyError as exc:
        logger.warning("Skipping startup category seed: %s", exc)
    finally:
        db_generator.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    description="Backend API for SpendWise – Intelligent Expense Tracker.",
    version="0.1.0",
    lifespan=lifespan,
)

default_dev_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://spend-wise-bay-eta.vercel.app",
]
allowed_origins = list(
    dict.fromkeys([*settings.cors_origins_list, *default_dev_origins])
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(categories_router)
app.include_router(transactions_router)
app.include_router(budgets_router)
app.include_router(dashboard_router)
app.include_router(ml_router)
app.include_router(chat_router)
app.include_router(notifications_router)


@app.get("/", tags=["Health"])
def read_root():
    """Return basic API status."""
    return {"message": "SpendWise API is running"}


@app.get("/health", tags=["Health"])
def health_check():
    """Return service health status."""
    return {"status": "ok"}
