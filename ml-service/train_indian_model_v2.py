
import pandas as pd
import numpy as np
import joblib

from pathlib import Path
from sklearn.model_selection import train_test_split
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder
from sklearn.impute import SimpleImputer
from sklearn.ensemble import RandomForestClassifier, ExtraTreesClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    recall_score
)
from xgboost import XGBClassifier

# 1. Load data
data = pd.read_csv("datasets/indian_roads_dataset.csv")
data.columns = data.columns.str.strip().str.lower()

TARGET = "accident_severity"

# 2. Clean target
data = data.dropna(subset=[TARGET]).copy()
data[TARGET] = data[TARGET].astype(str).str.strip().str.lower()

# 3. Remove leakage and unsuitable columns
excluded = [
    TARGET,
    "accident_id",
    "vehicles_involved",
    "casualties",
    "festival",
    "risk_score",
    "cause"
]

X = data.drop(columns=excluded, errors="ignore")
y = data[TARGET]

# 4. Remove constant columns
X = X.loc[:, X.nunique(dropna=False) > 1]

# Convert date/time to useful numerical features
if "date" in X.columns:
    date = pd.to_datetime(X["date"], dayfirst=True, errors="coerce")
    X["month"] = date.dt.month
    X["day"] = date.dt.day
    X = X.drop(columns=["date"])

if "time" in X.columns:
    X["hour_from_time"] = pd.to_datetime(
        X["time"], format="%H:%M", errors="coerce"
    ).dt.hour
    X = X.drop(columns=["time"])

# Drop columns with excessive missing values
missing_ratio = X.isnull().mean()
X = X.loc[:, missing_ratio < 0.50]

# Identify columns
categorical = X.select_dtypes(
    include=["object", "category", "str"]
).columns.tolist()

numerical = X.select_dtypes(
    include=["number", "bool"]
).columns.tolist()

# 5. Preprocessing
preprocessor = ColumnTransformer([
    (
        "numeric",
        SimpleImputer(strategy="median"),
        numerical
    ),
    (
        "categorical",
        Pipeline([
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("encoder", OneHotEncoder(handle_unknown="ignore"))
        ]),
        categorical
    )
])

# 6. Encode target
classes = sorted(y.unique())
class_to_number = {name: index for index, name in enumerate(classes)}
y_encoded = y.map(class_to_number)

# 7. Split data
X_train, X_test, y_train, y_test = train_test_split(
    X,
    y_encoded,
    test_size=0.20,
    random_state=42,
    stratify=y_encoded
)

# 8. Models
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
    ),
    "XGBoost": XGBClassifier(
        n_estimators=300,
        max_depth=6,
        learning_rate=0.05,
        subsample=0.8,
        colsample_bytree=0.8,
        objective="multi:softprob",
        num_class=len(classes),
        eval_metric="mlogloss",
        random_state=42,
        n_jobs=-1
    )
}

best_model = None
best_name = ""
best_f1 = -1

# 9. Train and compare
for name, estimator in models.items():

    pipeline = Pipeline([
        ("preprocessor", preprocessor),
        ("model", estimator)
    ])

    pipeline.fit(X_train, y_train)
    predictions = pipeline.predict(X_test)

    accuracy = accuracy_score(y_test, predictions)
    macro_f1 = f1_score(
        y_test, predictions, average="macro"
    )

    fatal_index = class_to_number["fatal"]
    fatal_recall = recall_score(
        y_test,
        predictions,
        labels=[fatal_index],
        average="macro",
        zero_division=0
    )

    print("\n==========", name, "==========")
    print("Accuracy:", round(accuracy, 4))
    print("Macro F1:", round(macro_f1, 4))
    print("Fatal Recall:", round(fatal_recall, 4))

    print("\nClassification Report:")
    print(classification_report(
        y_test,
        predictions,
        labels=list(range(len(classes))),
        target_names=classes,
        zero_division=0
    ))

    print("Confusion Matrix:")
    print(confusion_matrix(
        y_test,
        predictions,
        labels=list(range(len(classes)))
    ))

    if macro_f1 > best_f1:
        best_f1 = macro_f1
        best_model = pipeline
        best_name = name

# 10. Save best model separately
joblib.dump(
    {
        "model": best_model,
        "features": X.columns.tolist(),
        "classes": classes,
        "model_name": best_name,
        "model_version": "v2.0"
    },
    "indian_severity_model_v2.pkl"
)

print("\n================================")
print("BEST MODEL:", best_name)
print("BEST MACRO F1:", round(best_f1, 4))
print("Saved: indian_severity_model_v2.pkl")
print("================================")
