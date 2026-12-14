
import pandas as pd

# Load dataset
data = pd.read_csv("datasets/accident_data.csv")

print("Original Dataset:")
print(data.head())

# Separate input features and target
X = data.drop("accident", axis=1)
y = data["accident"]

# Convert categorical columns into numerical columns
X_encoded = pd.get_dummies(X, columns=[
    "weather",
    "light_condition",
    "road_type"
], dtype=int)

print("\nPreprocessed Dataset:")
print(X_encoded.head())

print("\nFeature Columns:")
print(X_encoded.columns.tolist())

print("\nTarget Values:")
print(y.head())

# Save preprocessed data
processed_data = X_encoded.copy()
processed_data["accident"] = y

processed_data.to_csv(
    "datasets/processed_accident_data.csv",
    index=False
)

print("\nPreprocessed dataset saved successfully!")
