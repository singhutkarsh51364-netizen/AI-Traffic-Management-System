
import pandas as pd

# Load the accident dataset
data = pd.read_csv("datasets/accident_data.csv")

# Display first five records
print("\nFIRST FIVE RECORDS:")
print(data.head())

# Display dataset information
print("\nDATASET INFORMATION:")
print(data.info())

# Check missing values
print("\nMISSING VALUES:")
print(data.isnull().sum())

# Count accident and non-accident records
print("\nACCIDENT DISTRIBUTION:")
print(data["accident"].value_counts())

# Display dataset dimensions
print("\nDATASET SHAPE:")
print(data.shape)
