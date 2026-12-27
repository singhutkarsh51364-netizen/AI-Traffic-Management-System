import pandas as pd
import numpy as np
import joblib
from pathlib import Path

from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    average_precision_score,
    confusion_matrix,
    classification_report,
    precision_recall_curve
)
from xgboost import XGBClassifier

BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "datasets" / "chattanooga_features.csv"
MODEL_PATH = BASE_DIR / "chattanooga_xgboost_model.pkl"


def main():
    print("Loading cleaned dataset...")
    df = pd.read_csv(DATA_PATH)

    if "label" not in df.columns:
        raise ValueError("Missing label column.")

    y = df["label"].astype(int)
    if set(y.unique()) != {0, 1}:
        raise ValueError("Expected labels 0 and 1.")

    # Use sensor features only, not road or mile identifiers.
    X = df.filter(regex=r"^(speed|volume|occupancy)_i")
    X = X.apply(pd.to_numeric, errors="coerce")
    X = X.replace([np.inf, -np.inf], np.nan)

    if X.shape[1] == 0:
        raise ValueError("No sensor features found.")

    # Reserve 20% for final testing.
    X_dev, X_test, y_dev, y_test = train_test_split(
        X, y, test_size=0.20,
        stratify=y, random_state=42
    )

    # Split remaining 80% into 60% train and 20% validation.
    X_train, X_val, y_train, y_val = train_test_split(
        X_dev, y_dev, test_size=0.25,
        stratify=y_dev, random_state=42
    )

    # Decide which columns to keep using training data only.
    columns = X_train.columns[X_train.notna().any()].tolist()
    if not columns:
        raise ValueError("All training features are missing.")

    X_train = X_train[columns]
    X_val = X_val[columns]
    X_test = X_test[columns]

    print("\nFeatures:", len(columns))
    print("Training records:", len(X_train))
    print("Validation records:", len(X_val))
    print("Testing records:", len(X_test))
    print("\nTraining labels:")
    print(y_train.value_counts().sort_index())

    negative = int((y_train == 0).sum())
    positive = int((y_train == 1).sum())

    model = XGBClassifier(
        n_estimators=500,
        max_depth=4,
        learning_rate=0.03,
        subsample=0.8,
        colsample_bytree=0.8,
        min_child_weight=3,
        reg_lambda=5,
        scale_pos_weight=negative / positive,
        objective="binary:logistic",
        eval_metric="aucpr",
        missing=np.nan,
        tree_method="hist",
        random_state=42,
        n_jobs=-1
    )

    print("\nTraining XGBoost...")
    model.fit(X_train, y_train)

    # Choose the threshold with the highest validation F1.
    val_probs = model.predict_proba(X_val)[:, 1]
    precision, recall, thresholds = precision_recall_curve(
        y_val, val_probs
    )

    f1_values = (
        2 * precision[:-1] * recall[:-1]
        / np.maximum(precision[:-1] + recall[:-1], 1e-12)
    )

    best_index = int(np.argmax(f1_values))
    threshold = float(thresholds[best_index])

    print(f"\nSelected threshold: {threshold:.4f}")
    print(f"Validation F1: {f1_values[best_index]:.4f}")
    print(
        "Validation average precision:",
        round(average_precision_score(y_val, val_probs), 4)
    )

    # Evaluate the fixed threshold on the test set.
    test_probs = model.predict_proba(X_test)[:, 1]
    predictions = (test_probs >= threshold).astype(int)

    print("\n========== TEST EVALUATION ==========")
    print(f"Accuracy: {accuracy_score(y_test, predictions):.4f}")
    print(f"Precision: {precision_score(y_test, predictions, zero_division=0):.4f}")
    print(f"Recall: {recall_score(y_test, predictions, zero_division=0):.4f}")
    print(f"F1 Score: {f1_score(y_test, predictions, zero_division=0):.4f}")
    print(f"Average Precision: {average_precision_score(y_test, test_probs):.4f}")
    print(f"Always-negative baseline: {(y_test == 0).mean():.4f}")

    print("\nConfusion matrix [[TN, FP], [FN, TP]]:")
    print(confusion_matrix(y_test, predictions, labels=[0, 1]))

    print("\nClassification report:")
    print(classification_report(
        y_test, predictions,
        labels=[0, 1],
        target_names=["Non-accident", "Accident"],
        zero_division=0
    ))

    # Save separately so the previous model is not overwritten.
    new_path = MODEL_PATH.with_name("chattanooga_xgboost_clean.pkl")
    joblib.dump({
        "model": model,
        "feature_columns": columns,
        "model_version": "xgboost_clean_v2",
        "threshold": threshold
    }, new_path)

    print("\nModel saved to:", new_path)


if __name__ == "__main__":
    main()