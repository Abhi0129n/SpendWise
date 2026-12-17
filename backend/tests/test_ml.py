"""Integration tests for POST /api/ml/categorize endpoint."""

from fastapi.testclient import TestClient

from app.database import Base, get_db
from app.main import app
from app.services.ml_service import reset_model_cache
from tests.test_auth import override_get_db, test_engine


def _register_token(client: TestClient, email: str = "mltester@example.com") -> str:
    """Register a test user and return a valid Bearer JWT."""
    resp = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": "StrongPass123!",
            "full_name": "ML Tester",
        },
    )
    assert resp.status_code == 201, resp.text
    return resp.json()["access_token"]


def test_ml_categorize_requires_authentication():
    """POST /api/ml/categorize must return 401 when no JWT Bearer token is supplied."""
    Base.metadata.create_all(bind=test_engine)
    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/api/ml/categorize",
                json={"description": "Swiggy lunch order"},
            )
            assert resp.status_code == 401
    finally:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=test_engine)


def test_ml_categorize_auto_detects_income_and_expense_without_transaction_type():
    """POST /api/ml/categorize predicts both predicted_type and predicted_category when transaction_type is omitted."""
    Base.metadata.create_all(bind=test_engine)
    app.dependency_overrides[get_db] = override_get_db
    reset_model_cache()
    try:
        with TestClient(app) as client:
            token = _register_token(client, email="mlautotype@example.com")
            headers = {"Authorization": f"Bearer {token}"}

            # Income description without transaction_type
            income_resp = client.post(
                "/api/ml/categorize",
                headers=headers,
                json={"description": "Monthly salary credited"},
            )
            assert income_resp.status_code == 200, income_resp.text
            income_data = income_resp.json()
            assert income_data["predicted_type"] == "income"
            assert income_data["predicted_category"] == "Salary"
            assert income_data["confidence"] >= 0.60
            assert income_data["needs_review"] is False
            assert income_data["top_3"][0]["transaction_type"] == "income"

            # Expense description without transaction_type
            expense_resp = client.post(
                "/api/ml/categorize",
                headers=headers,
                json={"description": "Swiggy lunch order"},
            )
            assert expense_resp.status_code == 200, expense_resp.text
            expense_data = expense_resp.json()
            assert expense_data["predicted_type"] == "expense"
            assert expense_data["predicted_category"] == "Food & Dining"
            assert expense_data["confidence"] >= 0.60
            assert expense_data["needs_review"] is False
            assert expense_data["top_3"][0]["transaction_type"] == "expense"

            # Everyday verb phrasing ("zomato delivered") without transaction_type
            zomato_resp = client.post(
                "/api/ml/categorize",
                headers=headers,
                json={"description": "zomato delivered"},
            )
            assert zomato_resp.status_code == 200, zomato_resp.text
            zomato_data = zomato_resp.json()
            assert zomato_data["predicted_category"] == "Food & Dining"
            assert zomato_data["predicted_type"] == "expense"
            assert zomato_data["confidence"] >= 0.60
            assert zomato_data["needs_review"] is False

            # Empty-string transaction_type ("") must normalize to None without 422
            empty_type_resp = client.post(
                "/api/ml/categorize",
                headers=headers,
                json={"description": "zomato delivered", "transaction_type": ""},
            )
            assert empty_type_resp.status_code == 200, empty_type_resp.text
            assert empty_type_resp.json()["predicted_category"] == "Food & Dining"
            assert empty_type_resp.json()["predicted_type"] == "expense"
    finally:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=test_engine)


def test_ml_categorize_confident_and_ambiguous_predictions():
    """POST /api/ml/categorize supports explicit transaction_type filtering and flags ambiguous inputs."""
    Base.metadata.create_all(bind=test_engine)
    app.dependency_overrides[get_db] = override_get_db
    reset_model_cache()
    try:
        with TestClient(app) as client:
            token = _register_token(client, email="mlconfident@example.com")
            headers = {"Authorization": f"Bearer {token}"}

            # Confident expense prediction with explicit transaction_type
            resp = client.post(
                "/api/ml/categorize",
                headers=headers,
                json={"description": "Swiggy lunch order", "transaction_type": "expense"},
            )
            assert resp.status_code == 200, resp.text
            data = resp.json()
            assert data["predicted_category"] == "Food & Dining"
            assert data["predicted_type"] == "expense"
            assert data["confidence"] >= 0.60
            assert data["needs_review"] is False
            assert len(data["top_3"]) == 3
            assert data["top_3"][0]["category"] == "Food & Dining"

            # Noisy UPI / typo strings
            upi_resp = client.post(
                "/api/ml/categorize",
                headers=headers,
                json={"description": "Paid to HP Petrol", "transaction_type": "expense"},
            )
            assert upi_resp.status_code == 200
            assert upi_resp.json()["predicted_category"] == "Transportation"
            assert upi_resp.json()["predicted_type"] == "expense"

            # Ambiguous / low-confidence English description should trigger needs_review=True
            ambiguous_resp = client.post(
                "/api/ml/categorize",
                headers=headers,
                json={"description": "online payment", "transaction_type": "expense"},
            )
            assert ambiguous_resp.status_code == 200, ambiguous_resp.text
            ambiguous = ambiguous_resp.json()
            assert ambiguous["confidence"] < 0.40
            assert ambiguous["needs_review"] is True
            assert len(ambiguous["top_3"]) == 3

            # Completely unknown UPI noise should also trigger needs_review=True
            unknown_resp = client.post(
                "/api/ml/categorize",
                headers=headers,
                json={"description": "UPI/DR/998877/xyzqwerty"},
            )
            assert unknown_resp.status_code == 200
            assert unknown_resp.json()["confidence"] < 0.60
            assert unknown_resp.json()["needs_review"] is True
    finally:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=test_engine)


def test_ml_categorize_graceful_fallback_when_model_missing(monkeypatch, tmp_path):
    """If the joblib artifact is missing, service falls back gracefully without crashing."""
    from app.services import ml_service

    missing_path = tmp_path / "nonexistent_model.joblib"
    monkeypatch.setattr(ml_service, "DEFAULT_MODEL_PATH", missing_path)
    reset_model_cache()

    Base.metadata.create_all(bind=test_engine)
    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as client:
            token = _register_token(client, email="mlfallback@example.com")
            resp = client.post(
                "/api/ml/categorize",
                headers={"Authorization": f"Bearer {token}"},
                json={"description": "Swiggy lunch order"},
            )
            assert resp.status_code == 200
            data = resp.json()
            assert data["predicted_category"] == "Other Expense"
            assert data["predicted_type"] == "expense"
            assert data["confidence"] == 0.0
            assert data["needs_review"] is True
            assert len(data["top_3"]) == 3
    finally:
        reset_model_cache()
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=test_engine)
