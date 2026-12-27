
import pandas as pd
import numpy as np
import joblib

from pathlib import Path

from sklearn.model_selection import GroupShuffleSplit
from sklearn.impute import SimpleImputer
from sklearn.ensemble import RandomForestClassifier
from sklearn.pipeline import Pipeline

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    average_precision_score,
    confusion_matrix,
    classification_report
)

BASE_DIR = Path(__file__).resolve().parent

DATA_FILE = BASE_DIR / "datasets" / "chattanooga_features.csv"

MODEL_FILE = BASE_DIR / "chattanooga_features_model.pkl"

# Load dataset
df = pd.read_csv(DATA_FILE)

# Separate features and target
X = df.drop(columns=["label", "road", "mile"])
y = df["label"]

# Use road and mile to keep locations separated across splits.
groups = df["road"].astype(str) + "_" + df["mile"].astype(str)

# Split data by location
splitter = GroupShuffleSplit(
    n_splits=1,
    test_size=0.20,
    random_state=42
)

train_idx, test_idx = next(
    splitter.split(X, y, groups)
)

X_train = X.iloc[train_idx]
X_test = X.iloc[test_idx]

y_train = y.iloc[train_idx]
y_test = y.iloc[test_idx]

print("Training records:", len(X_train))
print("Testing records:", len(X_test))

print("\nTraining labels:")
print(y_train.value_counts())

print("\nTesting labels:")
print(y_test.value_counts())

# Build model pipeline
model = Pipeline([
    ("imputer", SimpleImputer(strategy="median")),
    ("classifier", RandomForestClassifier(
        n_estimators=300,
        max_depth=12,
        min_samples_leaf=3,
        class_weight="balanced_subsample",
        random_state=42,
        n_jobs=-1
    ))
])

# Train
print("\nTraining model...")

model.fit(X_train, y_train)

# Predict probabilities
probabilities = model.predict_proba(X_test)[:, 1]

# Evaluate at default threshold
predictions = (probabilities >= 0.50).astype(int)

print("\nMODEL EVALUATION")
print("==============================")

print("Accuracy:", accuracy_score(y_test, predictions))

print("Precision:", precision_score(
    y_test, predictions, zero_division=0
))

print("Recall:", recall_score(
    y_test, predictions, zero_division=0
))

print("F1 Score:", f1_score(
    y_test, predictions, zero_division=0
))

print("Average Precision:", average_precision_score(
    y_test, probabilities
))

print("\nConfusion Matrix:")
print(confusion_matrix(y_test, predictions))

print("\nClassification Report:")
print(classification_report(
    y_test, predictions, zero_division=0
))

# Save model and feature names
joblib.dump({
    "model": model,
    "features": X.columns.tolist()
}, MODEL_FILE)

print("\nModel saved to:", MODEL_FILE)
