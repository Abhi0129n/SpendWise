"""Train and benchmark expense categorisation pipelines for SpendWise."""

from __future__ import annotations

from datetime import datetime, timezone
import json
from pathlib import Path
import sys

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

REPO_ROOT = Path(__file__).resolve().parents[1]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from ml.prepare_dataset import DEFAULT_OUTPUT_PATH, main as prepare_dataset_main  # noqa: E402

ARTIFACT_DIR = REPO_ROOT / "backend" / "app" / "ml_models"
MODEL_PATH = ARTIFACT_DIR / "expense_categorizer.joblib"
METADATA_PATH = ARTIFACT_DIR / "model_metadata.json"
RANDOM_STATE = 42


def build_feature_union() -> FeatureUnion:
    """Combine word and character n-gram TF-IDF representations."""
    return FeatureUnion(
        transformer_list=[
            (
                "word_tfidf",
                TfidfVectorizer(
                    ngram_range=(1, 2),
                    sublinear_tf=True,
                    min_df=2,
                    max_features=6000,
                    dtype=np.float32,
                ),
            ),
            (
                "char_tfidf",
                TfidfVectorizer(
                    analyzer="char_wb",
                    ngram_range=(3, 5),
                    sublinear_tf=True,
                    min_df=2,
                    max_features=8000,
                    dtype=np.float32,
                ),
            ),
        ]
    )


def build_candidate_pipelines() -> dict[str, Pipeline]:
    """Create the three benchmark classification pipelines."""
    return {
        "TF-IDF + Logistic Regression": Pipeline(
            [
                ("features", build_feature_union()),
                (
                    "clf",
                    LogisticRegression(
                        C=5.0,
                        max_iter=1000,
                        random_state=RANDOM_STATE,
                    ),
                ),
            ]
        ),
        "TF-IDF + Calibrated LinearSVC": Pipeline(
            [
                ("features", build_feature_union()),
                (
                    "clf",
                    CalibratedClassifierCV(
                        estimator=LinearSVC(C=1.0, random_state=RANDOM_STATE),
                        cv=3,
                        method="sigmoid",
                    ),
                ),
            ]
        ),
        "TF-IDF + Random Forest": Pipeline(
            [
                ("features", build_feature_union()),
                (
                    "clf",
                    RandomForestClassifier(
                        n_estimators=150,
                        max_depth=45,
                        random_state=RANDOM_STATE,
                        n_jobs=-1,
                    ),
                ),
            ]
        ),
    }


def load_or_generate_dataset(dataset_path: Path = DEFAULT_OUTPUT_PATH) -> pd.DataFrame:
    """Load prepared dataset CSV, generating it first if missing."""
    if not dataset_path.exists():
        prepare_dataset_main(dataset_path)
    df = pd.read_csv(dataset_path)
    df = df.dropna(subset=["cleaned_description", "category"]).drop_duplicates(
        subset=["cleaned_description"]
    )
    return df.reset_index(drop=True)


def train_and_benchmark() -> dict[str, object]:
    """Run stratified 80/20 split, benchmark models, and persist the winner."""
    df = load_or_generate_dataset()

    X = df["cleaned_description"].astype(str)
    y = df["category"].astype(str)

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.20,
        stratify=y,
        random_state=RANDOM_STATE,
    )

    # Verify zero overlap between train and test cleaned descriptions
    overlap = set(X_train).intersection(set(X_test))
    assert not overlap, f"Train/test leakage detected: {len(overlap)} shared samples"

    pipelines = build_candidate_pipelines()
    results: list[dict[str, object]] = []
    trained_models: dict[str, Pipeline] = {}
    predictions_by_model: dict[str, np.ndarray] = {}

    for name, pipeline in pipelines.items():
        pipeline.fit(X_train, y_train)
        y_pred = pipeline.predict(X_test)
        acc = float(accuracy_score(y_test, y_pred))
        macro_f1 = float(f1_score(y_test, y_pred, average="macro"))

        trained_models[name] = pipeline
        predictions_by_model[name] = y_pred
        results.append(
            {
                "model": name,
                "accuracy": round(acc, 4),
                "macro_f1": round(macro_f1, 4),
            }
        )

    # Sort primarily by Macro F1, then Accuracy
    results.sort(key=lambda r: (r["macro_f1"], r["accuracy"]), reverse=True)

    print("\n=== SpendWise Categorizer Benchmark (80/20 Stratified Split) ===")
    print(f"{'Model':<34} {'Accuracy':>10} {'Macro F1':>10}")
    print("-" * 56)
    for row in results:
        print(f"{row['model']:<34} {row['accuracy']:>10.4f} {row['macro_f1']:>10.4f}")

    best_row = results[0]
    best_name = str(best_row["model"])
    best_pipeline = trained_models[best_name]
    best_preds = predictions_by_model[best_name]

    print(f"\nWinning Model: {best_name}")
    print("\n=== Per-Class Classification Report (Best Model) ===")
    print(classification_report(y_test, best_preds, digits=4))

    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(best_pipeline, MODEL_PATH, compress=3)

    category_type_map = (
        df.drop_duplicates(subset=["category"])
        .set_index("category")["transaction_type"]
        .to_dict()
    )

    metadata = {
        "winning_model": best_name,
        "metrics": {
            "accuracy": best_row["accuracy"],
            "macro_f1": best_row["macro_f1"],
        },
        "benchmark": results,
        "classes": [str(c) for c in best_pipeline.classes_],
        "category_types": {str(k): str(v) for k, v in category_type_map.items()},
        "dataset_size": int(len(df)),
        "train_size": int(len(X_train)),
        "test_size": int(len(X_test)),
        "artifact_size_kb": round(MODEL_PATH.stat().st_size / 1024, 2),
        "trained_at": datetime.now(timezone.utc).isoformat(),
    }

    METADATA_PATH.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    print(
        f"Saved winning model to {MODEL_PATH} ({metadata['artifact_size_kb']} KB)"
    )
    print(f"Saved metadata to {METADATA_PATH}")
    return metadata


if __name__ == "__main__":
    train_and_benchmark()
