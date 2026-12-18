"""Hybrid statistical + IsolationForest spending anomaly detection service."""

from __future__ import annotations

import calendar
from datetime import date
from typing import Optional

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sqlalchemy.orm import Session, joinedload

from app.models.transaction import Transaction
from app.schemas.ml import AnomaliesResponse, AnomalyItem

MIN_TOTAL_EXPENSES = 5
MIN_CATEGORY_EXPENSES = 3
MIN_ISOLATION_FOREST_EXPENSES = 8


def _format_inr(amount: float) -> str:
    """Format a rupee amount concisely for plain-English anomaly explanations."""
    if abs(amount - round(amount)) < 0.01:
        return f"₹{amount:,.0f}"
    return f"₹{amount:,.2f}"


def detect_spending_anomalies(
    db: Session,
    user_id: int,
    month: Optional[str] = None,
) -> AnomaliesResponse:
    """Detect unusual expense spikes using per-category IQR/Mean and IsolationForest."""
    all_expenses = (
        db.query(Transaction)
        .options(joinedload(Transaction.category))
        .filter(Transaction.user_id == user_id, Transaction.type == "expense")
        .order_by(Transaction.transaction_date.desc(), Transaction.id.desc())
        .all()
    )

    if len(all_expenses) < MIN_TOTAL_EXPENSES:
        return AnomaliesResponse(
            month=month,
            total_analyzed=len(all_expenses),
            anomaly_count=0,
            has_enough_data=False,
            message=(
                f"Need at least {MIN_TOTAL_EXPENSES} expense transactions to detect "
                f"spending anomalies (currently {len(all_expenses)})."
            ),
            anomalies=[],
        )

    month_start: Optional[date] = None
    month_end: Optional[date] = None
    if month:
        year_str, month_num_str = month.split("-")
        year, month_num = int(year_str), int(month_num_str)
        month_start = date(year, month_num, 1)
        month_end = date(year, month_num, calendar.monthrange(year, month_num)[1])

    records: list[dict[str, object]] = []
    for tx in all_expenses:
        cat_name = tx.category.name if tx.category is not None else "Uncategorized"
        tx_date = tx.transaction_date
        amount_val = float(tx.amount)
        in_target_month = True
        if month_start is not None and month_end is not None:
            in_target_month = month_start <= tx_date <= month_end

        records.append(
            {
                "transaction_id": tx.id,
                "description": tx.description,
                "category_name": cat_name,
                "amount": amount_val,
                "currency": tx.currency or "INR",
                "transaction_date": tx_date,
                "day_of_week": tx_date.weekday(),
                "is_weekend": int(tx_date.weekday() >= 5),
                "in_target_month": in_target_month,
            }
        )

    df = pd.DataFrame(records)
    overall_median = float(df["amount"].median())

    # 1. Per-Category Statistical Spike (IQR / Mean)
    stat_flags: dict[int, dict[str, float]] = {}
    for cat_name, group in df.groupby("category_name"):
        if len(group) < MIN_CATEGORY_EXPENSES:
            continue

        amounts = group["amount"].astype(float)
        q1 = float(amounts.quantile(0.25))
        q3 = float(amounts.quantile(0.75))
        iqr = q3 - q1
        cat_mean = float(amounts.mean())
        cat_median = float(amounts.median())
        threshold = max(q3 + 1.5 * iqr, cat_mean * 2.5)

        for _, row in group.iterrows():
            amt = float(row["amount"])
            if amt > threshold and amt > 0:
                ratio_to_mean = amt / cat_mean if cat_mean > 0 else 1.0
                ratio_to_thresh = amt / threshold if threshold > 0 else 1.0
                stat_score = min(1.0, max(0.5, 0.5 + (ratio_to_thresh - 1.0) * 0.25))
                stat_flags[int(row["transaction_id"])] = {
                    "cat_mean": cat_mean,
                    "cat_median": cat_median,
                    "ratio_to_mean": ratio_to_mean,
                    "score": stat_score,
                }

    # 2. Unsupervised Isolation Forest (when total expenses >= 8)
    iso_flags: dict[int, float] = {}
    if len(df) >= MIN_ISOLATION_FOREST_EXPENSES:
        category_codes = pd.Categorical(df["category_name"]).codes.astype(float)
        features = np.column_stack(
            [
                df["amount"].to_numpy(dtype=float),
                np.log1p(df["amount"].to_numpy(dtype=float)),
                df["day_of_week"].to_numpy(dtype=float),
                df["is_weekend"].to_numpy(dtype=float),
                category_codes,
            ]
        )

        iso_model = IsolationForest(contamination=0.1, random_state=42)
        preds = iso_model.fit_predict(features)
        # decision_function < 0 corresponds to anomalies; negate so larger = more anomalous
        raw_scores = -iso_model.decision_function(features)
        min_raw = float(np.min(raw_scores))
        max_raw = float(np.max(raw_scores))
        span = max(max_raw - min_raw, 1e-9)

        for idx, pred in enumerate(preds):
            amt = float(df.iloc[idx]["amount"])
            if pred == -1 and amt > overall_median:
                tx_id = int(df.iloc[idx]["transaction_id"])
                norm_score = (float(raw_scores[idx]) - min_raw) / span
                iso_flags[tx_id] = round(min(1.0, max(0.45, 0.45 + 0.55 * norm_score)), 4)

    # 3. Combine signals for transactions inside the requested month (or all)
    target_df = df[df["in_target_month"]] if month else df
    total_analyzed = int(len(target_df))

    if month and total_analyzed == 0:
        return AnomaliesResponse(
            month=month,
            total_analyzed=0,
            anomaly_count=0,
            has_enough_data=True,
            message=f"No expense transactions found for {month}.",
            anomalies=[],
        )

    anomalies: list[AnomalyItem] = []
    for _, row in target_df.iterrows():
        tx_id = int(row["transaction_id"])
        in_stat = tx_id in stat_flags
        in_iso = tx_id in iso_flags
        if not in_stat and not in_iso:
            continue

        amt = float(row["amount"])
        cat_name = str(row["category_name"])

        if in_stat and in_iso:
            detection_method = "both"
            combined_score = min(
                1.0,
                max(stat_flags[tx_id]["score"], iso_flags[tx_id], 0.8),
            )
        elif in_stat:
            detection_method = "statistical"
            combined_score = stat_flags[tx_id]["score"]
        else:
            detection_method = "isolation_forest"
            combined_score = iso_flags[tx_id]

        if in_stat:
            cat_mean = stat_flags[tx_id]["cat_mean"]
            ratio = stat_flags[tx_id]["ratio_to_mean"]
            is_high = in_iso or amt >= (cat_mean * 4.0)
            reason = (
                f"{_format_inr(amt)} in {cat_name} is {ratio:.1f}x higher than "
                f"your typical spend of {_format_inr(cat_mean)}"
            )
        else:
            is_high = False
            overall_ratio = amt / overall_median if overall_median > 0 else 1.0
            reason = (
                f"{_format_inr(amt)} in {cat_name} is {overall_ratio:.1f}x your "
                f"median expense ({_format_inr(overall_median)}) and diverges from "
                f"your normal spending pattern"
            )

        severity = "high" if is_high else "medium"
        anomalies.append(
            AnomalyItem(
                transaction_id=tx_id,
                description=row["description"] if pd.notna(row["description"]) else None,
                category_name=cat_name,
                amount=round(amt, 2),
                currency=str(row["currency"]),
                transaction_date=row["transaction_date"],
                severity=severity,
                anomaly_score=round(float(combined_score), 4),
                reason=reason,
                detection_method=detection_method,
            )
        )

    severity_rank = {"high": 0, "medium": 1}
    anomalies.sort(
        key=lambda item: (severity_rank[item.severity], -item.anomaly_score, -item.amount)
    )

    msg = (
        f"Found {len(anomalies)} unusual expense(s)."
        if anomalies
        else "No unusual spending spikes detected in your analyzed expenses."
    )

    return AnomaliesResponse(
        month=month,
        total_analyzed=total_analyzed,
        anomaly_count=len(anomalies),
        has_enough_data=True,
        message=msg,
        anomalies=anomalies,
    )
