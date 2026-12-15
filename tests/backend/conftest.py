"""Shared pytest fixtures for Phase 3 backend integration tests."""

from pathlib import Path
import sys

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import app.models  # noqa: E402, F401
from app.database import Base, get_db  # noqa: E402
from app.main import app as fastapi_app  # noqa: E402

SQLALCHEMY_TEST_URL = "sqlite://"
test_engine = create_engine(
    SQLALCHEMY_TEST_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def override_get_db():
    """Yield an isolated SQLite session for integration tests."""
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture()
def db_session():
    """Provide a direct SQLAlchemy session bound to the current test database."""
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(autouse=True)
def client():
    """Create tables, mount TestClient (running startup lifespan), and tear down cleanly."""
    Base.metadata.create_all(bind=test_engine)
    fastapi_app.dependency_overrides[get_db] = override_get_db
    with TestClient(fastapi_app) as test_client:
        yield test_client
    fastapi_app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=test_engine)


def register_and_get_headers(
    client: TestClient,
    *,
    email: str,
    full_name: str,
    password: str = "StrongPass123!",
    currency: str = "INR",
) -> tuple[dict[str, str], dict]:
    """Register a user and return Bearer auth headers plus user payload."""
    resp = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": password,
            "full_name": full_name,
            "currency": currency,
        },
    )
    assert resp.status_code == 201, resp.text
    payload = resp.json()
    headers = {"Authorization": f"Bearer {payload['access_token']}"}
    return headers, payload["user"]


@pytest.fixture()
def user_a_headers(client: TestClient) -> dict[str, str]:
    """Authenticated headers for primary test user A."""
    headers, _ = register_and_get_headers(
        client, email="usera@example.com", full_name="User Alpha"
    )
    return headers


@pytest.fixture()
def user_b_headers(client: TestClient) -> dict[str, str]:
    """Authenticated headers for secondary test user B."""
    headers, _ = register_and_get_headers(
        client, email="userb@example.com", full_name="User Beta"
    )
    return headers
