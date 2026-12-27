import pandas as pd
import joblib
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    average_precision_score
)

df = pd.read_csv("datasets/chattanooga_training.csv")

groups = df.groupby(["road", "mile"]).ngroup()

X = df.drop(columns=["road", "mile", "label"])
y = df["label"]

splitter = GroupShuffleSplit(
    n_splits=1, test_size=0.2, random_state=42
)

train_idx, test_idx = next(
    splitter.split(X, y, groups=groups)
)

X_train = X.iloc[train_idx]
X_test = X.iloc[test_idx]
y_train = y.iloc[train_idx]
y_test = y.iloc[test_idx]

model = Pipeline([
    ("imputer", SimpleImputer(strategy="median")),
    ("classifier", RandomForestClassifier(
        n_estimators=200,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1
    ))
])

print("Training model...", flush=True)
model.fit(X_train, y_train)

predictions = model.predict(X_test)
probabilities = model.predict_proba(X_test)[:, 1]

print("\nAccuracy:", accuracy_score(y_test, predictions))
print("\nClassification report:")
print(classification_report(
    y_test, predictions, zero_division=0
))
print("Confusion matrix:")
print(confusion_matrix(y_test, predictions))
print("Average precision:",
      average_precision_score(y_test, probabilities))

joblib.dump(model, "chattanooga_random_forest.pkl")
print("\nSaved: chattanooga_random_forest.pkl")