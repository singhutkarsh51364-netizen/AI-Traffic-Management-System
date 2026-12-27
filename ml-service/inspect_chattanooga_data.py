
import pandas as pd
import numpy as np

df = pd.read_csv("datasets/chattanooga_features.csv")

print("DATASET SHAPE:", df.shape)

print("\nCLASS DISTRIBUTION:")
print(df["label"].value_counts())

features = df.select_dtypes(include="number").columns.drop("label")

print("\nFEATURE COMPARISON")
print("==============================")

comparison = df.groupby("label")[features].mean().T

comparison.columns = ["Non-Accident", "Accident"]

comparison["Difference"] = (
    comparison["Accident"] - comparison["Non-Accident"]
)

comparison["Absolute Difference"] = (
    comparison["Difference"].abs()
)

comparison = comparison.sort_values(
    "Absolute Difference",
    ascending=False
)

print(comparison.head(30).to_string())

print("\nMISSING VALUE PERCENTAGE:")
missing = df[features].isna().mean() * 100

print(
    missing.sort_values(ascending=False)
    .head(20).round(2).to_string()
)

print("\nINSPECTION COMPLETED")
