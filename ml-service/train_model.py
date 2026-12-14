
import pandas as pd
import joblib

from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix

# Load processed dataset
data = pd.read_csv("datasets/processed_accident_data.csv")

# Separate features and target
X = data.drop("accident", axis=1)
y = data["accident"]

# Split dataset
X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.20,
    random_state=42,
    stratify=y
)

# Create Random Forest model
model = RandomForestClassifier(
    n_estimators=100,
    random_state=42,
    class_weight="balanced"
)

# Train model
model.fit(X_train, y_train)

# Make predictions
y_pred = model.predict(X_test)

# Evaluate model
print("\nMODEL ACCURACY:")
print(accuracy_score(y_test, y_pred))

print("\nCLASSIFICATION REPORT:")
print(classification_report(y_test, y_pred, zero_division=0))

print("\nCONFUSION MATRIX:")
print(confusion_matrix(y_test, y_pred))

# Save trained model
joblib.dump(
    {
        "model": model,
        "feature_columns": X.columns.tolist()
    },
    "accident_model.pkl"
)

print("\nModel saved successfully!")
