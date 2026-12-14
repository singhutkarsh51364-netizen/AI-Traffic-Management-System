
import pandas as pd
from sklearn.model_selection import train_test_split

# Load preprocessed dataset
data = pd.read_csv("datasets/processed_accident_data.csv")

# Separate features and target
X = data.drop("accident", axis=1)
y = data["accident"]

# Split dataset into training and testing sets
X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.20,
    random_state=42,
    stratify=y
)

print("Training and Testing Split Successful!")

print("\nTraining Features:", X_train.shape)
print("Testing Features:", X_test.shape)

print("\nTraining Target Distribution:")
print(y_train.value_counts())

print("\nTesting Target Distribution:")
print(y_test.value_counts())
