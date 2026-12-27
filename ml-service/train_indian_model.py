
import pandas as pd
import numpy as np
import joblib

from pathlib import Path
from sklearn.model_selection import train_test_split
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.impute import SimpleImputer
from sklearn.ensemble import RandomForestClassifier, ExtraTreesClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score
)

# 1. Load dataset
DATA_PATH = Path("datasets/indian_roads_dataset.csv")
data = pd.read_csv(DATA_PATH)

print("Original dataset shape:", data.shape)

# 2. Define target
TARGET = "accident_severity"

# 3. Remove rows without target
data = data.dropna(subset=[TARGET]).copy()

# 4. Select only potentially pre-accident features.
# Exclude post-accident information and unverified risk score.
excluded_columns = [
    TARGET,
    "vehicles_involved",
    "casualties",
    "festival",
    "risk_score"
]

X = data.drop(columns=excluded_columns, errors="ignore")
y = data[TARGET].astype(str).str.strip().str.lower()

# Remove constant columns
X = X.loc[:, X.nunique(dropna=False) > 1]

# Identify feature types
categorical_features = X.select_dtypes(
    include=["object", "category", "str"]
).columns.tolist()

numerical_features = X.select_dtypes(
    include=["number", "bool"]
).columns.tolist()

print("\nFeatures used:", X.columns.tolist())
print("\nSeverity distribution:")
print(y.value_counts())

# 5. Preprocessing
numeric_pipeline = Pipeline([
    ("imputer", SimpleImputer(strategy="median")),
    ("scaler", StandardScaler())
])

categorical_pipeline = Pipeline([
    ("imputer", SimpleImputer(strategy="most_frequent")),
    ("encoder", OneHotEncoder(handle_unknown="ignore"))
])

preprocessor = ColumnTransformer([
    ("numeric", numeric_pipeline, numerical_features),
    ("categorical", categorical_pipeline, categorical_features)
])

# 6. Split data
X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.20,
    random_state=42,
    stratify=y
)

# 7. Compare algorithms
models = {
    "Random Forest": RandomForestClassifier(
        n_estimators=300,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1
    ),
    "Extra Trees": ExtraTreesClassifier(
        n_estimators=300,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1
    )
}

best_name = None
best_pipeline = None
best_score = -1

for name, estimator in models.items():

    pipeline = Pipeline([
        ("preprocessor", preprocessor),
        ("model", estimator)
    ])

    pipeline.fit(X_train, y_train)

    predictions = pipeline.predict(X_test)

    accuracy = accuracy_score(y_test, predictions)
    macro_f1 = f1_score(
        y_test,
        predictions,
        average="macro"
    )

    print(f"\n===== {name} =====")
    print("Accuracy:", round(accuracy, 4))
    print("Macro F1:", round(macro_f1, 4))
    print("\nClassification Report:")
    print(classification_report(y_test, predictions))
    print("Confusion Matrix:")
    print(confusion_matrix(
        y_test,
        predictions,
        labels=sorted(y.unique())
    ))

    if macro_f1 > best_score:
        best_score = macro_f1
        best_name = name
        best_pipeline = pipeline

# 8. Save best model
joblib.dump(
    {
        "model": best_pipeline,
        "features": X.columns.tolist(),
        "classes": sorted(y.unique()),
        "model_name": best_name,
        "model_version": "2.0"
    },
    "indian_severity_model.pkl"
)

print("\n================================")
print("BEST MODEL:", best_name)
print("BEST MACRO F1:", round(best_score, 4))
print("Model saved: indian_severity_model.pkl")
print("================================")
