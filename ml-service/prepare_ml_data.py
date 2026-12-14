
import pandas as pd

# Load severity dataset
df = pd.read_csv("datasets/india_accidents_severity.csv")

# Convert date and time
df["Date"] = pd.to_datetime(df["Date"])
df["Time"] = pd.to_datetime(
    df["Time"],
    format="%H:%M:%S"
)

# Extract time-based features
df["Month"] = df["Date"].dt.month
df["DayOfWeek"] = df["Date"].dt.dayofweek
df["Hour"] = df["Time"].dt.hour

# Remove columns that should not be model inputs
df = df.drop(columns=[
    "Accident_ID",
    "Date",
    "Time",
    "Number_of_Deaths",
    "Severity"
])

# Keep the target separately
original = pd.read_csv("datasets/india_accidents_severity.csv")
target = original["Severity"]

# Add target back for the prepared dataset
df["Severity"] = target

# Save prepared data
df.to_csv(
    "datasets/severity_ml_ready.csv",
    index=False
)

print("ML preparation completed!")
print("\nPrepared columns:")
print(df.columns.tolist())

print("\nDataset shape:", df.shape)
print("\nMissing values:")
print(df.isnull().sum())
