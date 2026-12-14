
import pandas as pd

# Load the original dataset
input_file = "datasets/india_accidents_raw.csv"

df = pd.read_csv(input_file)

print("Original dataset shape:", df.shape)

# 1. Remove malformed accident IDs
valid_id = df["Accident_ID"].astype(str).str.fullmatch(r"\d+")
df = df[valid_id].copy()

# 2. Convert numeric columns safely
numeric_columns = [
    "Accident_ID",
    "Number_of_Deaths",
    "Number_of_Injuries",
    "Speed_Limit"
]

for column in numeric_columns:
    df[column] = pd.to_numeric(df[column], errors="coerce")

# 3. Remove records with missing required values
required_columns = [
    "Accident_ID",
    "State",
    "Date",
    "Time",
    "Reason",
    "Number_of_Deaths",
    "Number_of_Injuries",
    "Road_Type",
    "Weather_Conditions",
    "Alcohol_Involved",
    "Driver_Fatigue",
    "Road_Conditions",
    "Speed_Limit"
]

df = df.dropna(subset=required_columns)

# 4. Standardize category text
for column in [
    "State",
    "Reason",
    "Road_Type",
    "Weather_Conditions",
    "Alcohol_Involved",
    "Driver_Fatigue",
    "Road_Conditions"
]:
    df[column] = df[column].astype(str).str.strip()

df["Reason"] = df["Reason"].replace({
    "Drunk driving": "Drunk Driving",
    "Driver fatigue": "Driver Fatigue",
    "Poor road conditions": "Poor Road Conditions"
})

# 5. Validate dates
df["Date"] = pd.to_datetime(df["Date"], errors="coerce")
df = df.dropna(subset=["Date"])

# 6. Save a separate cleaned dataset
output_file = "datasets/india_accidents_cleaned.csv"
df.to_csv(output_file, index=False)

print("\nCleaning completed!")
print("Cleaned dataset shape:", df.shape)
print("Saved to:", output_file)
print("\nMissing values after cleaning:")
print(df.isnull().sum())
