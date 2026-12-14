"""Unit and integration tests for SpendWise ORM models and JWT authentication."""

from datetime import timedelta
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from sqlalchemy.schema import CreateTable

from app.core.security import create_access_token, hash_password, verify_password
from app.database import Base, get_db
from app.main import app
from app.models import (
    Budget,
    Category,
    Notification,
    RecurringTransaction,
    Transaction,
    User,
)

# Isolated in-memory SQLite database for fast auth route testing
SQLALCHEMY_TEST_URL = "sqlite://"
test_engine = create_engine(
    SQLALCHEMY_TEST_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def override_get_db():
    """Yield an isolated test database session."""
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(autouse=True)
def setup_database():
    """Create and tear down all tables cleanly for each test."""
    Base.metadata.create_all(bind=test_engine)
    app.dependency_overrides[get_db] = override_get_db
    yield
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=test_engine)


client = TestClient(app)


def test_orm_models_compile_for_postgresql():
    """Ensure all 6 ORM models register in metadata and compile PostgreSQL DDL."""
    expected_tables = {
        "users",
        "categories",
        "recurring_transactions",
        "transactions",
        "budgets",
        "notifications",
    }
    assert expected_tables.issubset(Base.metadata.tables.keys())

    for model in (User, Category, RecurringTransaction, Transaction, Budget, Notification):
        ddl = str(CreateTable(model.__table__).compile(dialect=postgresql.dialect()))
        assert model.__tablename__ in ddl


def test_password_hashing_and_verification():
    """Ensure pwdlib Argon2 hashes verify correctly and differ from plaintext."""
    raw = "StrongPass123!"
    hashed = hash_password(raw)
    assert hashed != raw
    assert verify_password(raw, hashed) is True
    assert verify_password("WrongPass123!", hashed) is False


def test_register_success_and_duplicate_email():
    """POST /api/auth/register normalizes email, defaults currency to INR, and rejects duplicates."""
    resp = client.post(
        "/api/auth/register",
        json={
            "email": "  Alice@Example.COM ",
            "password": "Password123!",
            "full_name": "Alice Tester",
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["token_type"] == "bearer"
    assert isinstance(data["access_token"], str) and len(data["access_token"]) > 10
    assert data["user"]["email"] == "alice@example.com"
    assert data["user"]["full_name"] == "Alice Tester"
    assert data["user"]["currency"] == "INR"
    assert data["user"]["is_active"] is True
    assert "password_hash" not in data["user"]

    dup_resp = client.post(
        "/api/auth/register",
        json={
            "email": "alice@example.com",
            "password": "AnotherPassword123!",
            "full_name": "Alice Duplicate",
        },
    )
    assert dup_resp.status_code == 400


def test_login_and_me_flow():
    """POST /api/auth/login and GET /api/auth/me authenticate valid users and reject invalid tokens."""
    client.post(
        "/api/auth/register",
        json={
            "email": "bob@example.com",
            "password": "BobPassword123!",
            "full_name": "Bob Builder",
            "currency": "USD",
        },
    )

    login_resp = client.post(
        "/api/auth/login",
        json={"email": "BOB@example.com", "password": "BobPassword123!"},
    )
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]
    assert login_resp.json()["user"]["currency"] == "USD"

    me_resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "bob@example.com"

    bad_login = client.post(
        "/api/auth/login",
        json={"email": "bob@example.com", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401

    no_auth = client.get("/api/auth/me")
    assert no_auth.status_code == 401

    bad_token = client.get(
        "/api/auth/me", headers={"Authorization": "Bearer invalid.token.here"}
    )
    assert bad_token.status_code == 401

    expired_token = create_access_token(
        subject=1, expires_delta=timedelta(minutes=-5)
    )
    expired_resp = client.get(
        "/api/auth/me", headers={"Authorization": f"Bearer {expired_token}"}
    )
    assert expired_resp.status_code == 401


def test_inactive_user_rejected_on_login_and_me():
    """Inactive users must receive 401 Unauthorized on both login and /me."""
    reg_resp = client.post(
        "/api/auth/register",
        json={
            "email": "inactive@example.com",
            "password": "Password123!",
            "full_name": "Inactive User",
        },
    )
    token = reg_resp.json()["access_token"]
    user_id = reg_resp.json()["user"]["id"]

    db = TestingSessionLocal()
    try:
        user = db.query(User).filter(User.id == user_id).first()
        user.is_active = False
        db.commit()
    finally:
        db.close()

    login_resp = client.post(
        "/api/auth/login",
        json={"email": "inactive@example.com", "password": "Password123!"},
    )
    assert login_resp.status_code == 401

    me_resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_resp.status_code == 401
