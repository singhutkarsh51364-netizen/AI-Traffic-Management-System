
import pandas as pd

df = pd.read_csv("datasets/indian_roads_dataset.csv")

print("\n--- SEVERITY COUNTS ---")
print(df["accident_severity"].value_counts())

print("\n--- RISK SCORE BY SEVERITY ---")
print(
    df.groupby("accident_severity")["risk_score"]
    .agg(["count", "mean", "min", "max"])
)

print("\n--- SEVERITY VS CAUSE ---")
print(pd.crosstab(
    df["cause"],
    df["accident_severity"],
    normalize="index"
).round(3))

print("\n--- SEVERITY VS WEATHER ---")
print(pd.crosstab(
    df["weather"],
    df["accident_severity"],
    normalize="index"
).round(3))

print("\n--- SEVERITY VS TRAFFIC DENSITY ---")
print(pd.crosstab(
    df["traffic_density"],
    df["accident_severity"],
    normalize="index"
).round(3))

print("\n--- SEVERITY VS CASUALTIES ---")
print(pd.crosstab(
    df["casualties"],
    df["accident_severity"],
    normalize="index"
).round(3))

print("\n--- RISK SCORE CORRELATION ---")
print(
    df.groupby("accident_severity")["risk_score"].mean()
)

print("\nDataset audit completed.")
