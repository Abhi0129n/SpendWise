"""Lazy-loaded scikit-learn inference service for transaction categorisation."""

from __future__ import annotations

import json
import logging
from pathlib import Path
import re
from threading import Lock
from typing import Any, Literal, Optional

import joblib

from app.schemas.ml import CategorizeResponse, CategoryPredictionItem
from app.services.category_service import (
    DEFAULT_EXPENSE_CATEGORIES,
    DEFAULT_INCOME_CATEGORIES,
)

logger = logging.getLogger(__name__)

APP_DIR = Path(__file__).resolve().parents[1]
DEFAULT_MODEL_PATH = APP_DIR / "ml_models" / "expense_categorizer.joblib"
DEFAULT_METADATA_PATH = APP_DIR / "ml_models" / "model_metadata.json"
LOW_CONFIDENCE_THRESHOLD = 0.40
MIN_TOP2_MARGIN = 0.15

EXPENSE_CATEGORY_NAMES: tuple[str, ...] = tuple(
    name for name, _, _ in DEFAULT_EXPENSE_CATEGORIES
)
INCOME_CATEGORY_NAMES: tuple[str, ...] = tuple(
    name for name, _, _ in DEFAULT_INCOME_CATEGORIES
)

DEFAULT_CATEGORY_TYPES: dict[str, Literal["expense", "income"]] = {
    **{name: "expense" for name in EXPENSE_CATEGORY_NAMES},
    **{name: "income" for name in INCOME_CATEGORY_NAMES},
}

_model_lock = Lock()
_cached_model: Optional[Any] = None
_cached_model_path: Optional[Path] = None
_cached_category_types: Optional[dict[str, Literal["expense", "income"]]] = None
_cached_metadata_path: Optional[Path] = None
_load_attempted_for_missing: bool = False


def clean_transaction_text(text: str) -> str:
    """Normalize raw UPI / bank statement descriptions matching ml/prepare_dataset.py."""
    if not isinstance(text, str):
        return ""
    value = text.lower().strip()
    value = re.sub(r"@[a-z0-9._-]+", " ", value)
    value = re.sub(
        r"\b(upi|imps|neft|rtgs|dr|cr|p2m|p2a|txn|ref|utr|pos|ach|vpa|id)\b",
        " ",
        value,
    )
    value = re.sub(r"\b\d{3,}\b", " ", value)
    value = re.sub(r"[₹$,./_\-:;#*]+", " ", value)
    value = re.sub(r"\s+", " ", value).strip()
    return value


def reset_model_cache() -> None:
    """Clear the cached categorizer pipeline and metadata (useful for tests)."""
    global _cached_model, _cached_model_path
    global _cached_category_types, _cached_metadata_path
    global _load_attempted_for_missing
    with _model_lock:
        _cached_model = None
        _cached_model_path = None
        _cached_category_types = None
        _cached_metadata_path = None
        _load_attempted_for_missing = False


def get_category_types_map(
    metadata_path: Optional[Path] = None,
) -> dict[str, Literal["expense", "income"]]:
    """Load category -> transaction_type mapping from model_metadata.json with safe fallback."""
    global _cached_category_types, _cached_metadata_path

    resolved_path = metadata_path or DEFAULT_METADATA_PATH
    if _cached_category_types is not None and _cached_metadata_path == resolved_path:
        return _cached_category_types

    with _model_lock:
        if _cached_category_types is not None and _cached_metadata_path == resolved_path:
            return _cached_category_types

        mapping: dict[str, Literal["expense", "income"]] = dict(DEFAULT_CATEGORY_TYPES)
        if resolved_path.exists():
            try:
                raw_meta = json.loads(resolved_path.read_text(encoding="utf-8"))
                meta_types = raw_meta.get("category_types", {})
                if isinstance(meta_types, dict):
                    for cat, tx_type in meta_types.items():
                        if tx_type in ("expense", "income"):
                            mapping[str(cat)] = tx_type
            except Exception as exc:  # pragma: no cover - defensive guard
                logger.warning("Failed to parse ML metadata at %s: %s", resolved_path, exc)

        _cached_category_types = mapping
        _cached_metadata_path = resolved_path
        return _cached_category_types


def get_categorizer_model(model_path: Optional[Path] = None) -> Optional[Any]:
    """Lazily load and cache the joblib categorisation pipeline; return None if missing."""
    global _cached_model, _cached_model_path, _load_attempted_for_missing

    resolved_path = model_path or DEFAULT_MODEL_PATH

    if _cached_model is not None and _cached_model_path == resolved_path:
        return _cached_model

    with _model_lock:
        if _cached_model is not None and _cached_model_path == resolved_path:
            return _cached_model

        if not resolved_path.exists():
            if not _load_attempted_for_missing:
                logger.warning(
                    "ML categorizer model not found at %s; using fallback predictions.",
                    resolved_path,
                )
                _load_attempted_for_missing = True
            return None

        try:
            _cached_model = joblib.load(resolved_path)
            _cached_model_path = resolved_path
            _load_attempted_for_missing = False
            logger.info("Loaded ML expense categorizer from %s", resolved_path)
        except Exception as exc:  # pragma: no cover - defensive guard for corrupt artifacts
            logger.error("Failed to load ML categorizer from %s: %s", resolved_path, exc)
            _cached_model = None
            _cached_model_path = None

        return _cached_model


def _fallback_response(
    transaction_type: Optional[Literal["expense", "income"]],
    category_types: dict[str, Literal["expense", "income"]],
) -> CategorizeResponse:
    """Return a safe low-confidence fallback response when the model or signal is unavailable."""
    effective_type: Literal["expense", "income"] = transaction_type or "expense"
    if effective_type == "income":
        candidates = ("Other Income", "Salary", "Refunds")
    else:
        candidates = ("Other Expense", "Shopping", "Food & Dining")

    top_3 = [
        CategoryPredictionItem(
            category=name,
            transaction_type=category_types.get(name, effective_type),
            confidence=0.0,
        )
        for name in candidates
    ]
    return CategorizeResponse(
        predicted_category=top_3[0].category,
        predicted_type=top_3[0].transaction_type,
        confidence=0.0,
        top_3=top_3,
        needs_review=True,
    )


def _has_known_tokens(model: Any, cleaned_text: str) -> bool:
    """Check whether cleaned_text activates at least one feature in the vectorizer."""
    features_step = getattr(model, "named_steps", {}).get("features")
    if features_step is None:
        return bool(cleaned_text)
    transformed = features_step.transform([cleaned_text])
    return bool(getattr(transformed, "nnz", 1) > 0)


def categorize_transaction(
    description: str,
    transaction_type: Optional[Literal["expense", "income"]] = None,
    model_path: Optional[Path] = None,
    metadata_path: Optional[Path] = None,
) -> CategorizeResponse:
    """Predict category and transaction type (auto-detected when transaction_type is None)."""
    category_types = get_category_types_map(metadata_path=metadata_path)
    model = get_categorizer_model(model_path=model_path)
    if model is None:
        return _fallback_response(transaction_type, category_types)

    cleaned = clean_transaction_text(description)
    if not cleaned or not _has_known_tokens(model, cleaned):
        return _fallback_response(transaction_type, category_types)

    if transaction_type is not None:
        allowed: Optional[set[str]] = {
            cat for cat, tx_type in category_types.items() if tx_type == transaction_type
        }
    else:
        allowed = None

    classes = [str(c) for c in getattr(model, "classes_", [])]

    if hasattr(model, "predict_proba"):
        probs = model.predict_proba([cleaned])[0]
        scored = [
            (cls, float(prob))
            for cls, prob in zip(classes, probs)
            if allowed is None or cls in allowed
        ]
    else:
        predicted = str(model.predict([cleaned])[0])
        if allowed is None or predicted in allowed:
            scored = [(predicted, 1.0)]
        else:
            fallback_cat = (
                "Other Expense" if transaction_type == "expense" else "Other Income"
            )
            scored = [(fallback_cat, 0.0)]

    if not scored:
        return _fallback_response(transaction_type, category_types)

    scored.sort(key=lambda item: item[1], reverse=True)
    top_3 = [
        CategoryPredictionItem(
            category=cat,
            transaction_type=category_types.get(cat, transaction_type),
            confidence=round(max(0.0, min(1.0, prob)), 4),
        )
        for cat, prob in scored[:3]
    ]

    best = top_3[0]
    top1_conf = best.confidence
    top2_conf = top_3[1].confidence if len(top_3) > 1 else 0.0
    needs_review = (
        top1_conf < LOW_CONFIDENCE_THRESHOLD
        and (top1_conf - top2_conf) < MIN_TOP2_MARGIN
    )
    predicted_type = best.transaction_type or transaction_type
    return CategorizeResponse(
        predicted_category=best.category,
        predicted_type=predicted_type,
        confidence=best.confidence,
        top_3=top_3,
        needs_review=needs_review,
    )


def predict_category(
    description: str,
    transaction_type: Optional[Literal["expense", "income"]] = None,
    model_path: Optional[Path] = None,
    metadata_path: Optional[Path] = None,
) -> CategorizeResponse:
    """Alias for categorize_transaction for external callers and AI tool handlers."""
    return categorize_transaction(
        description=description,
        transaction_type=transaction_type,
        model_path=model_path,
        metadata_path=metadata_path,
    )
