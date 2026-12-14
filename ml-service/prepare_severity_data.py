
import pandas as pd

# Load cleaned Indian accident dataset
df = pd.read_csv("datasets/india_accidents_cleaned.csv")

# Create severity labels based on fatalities
def classify_severity(deaths):
    if deaths == 0:
        return "Low"
    elif deaths == 1:
        return "Medium"
    else:
        return "High"

df["Severity"] = df["Number_of_Deaths"].apply(classify_severity)

# Display severity distribution
print("Severity distribution:")
print(df["Severity"].value_counts())

# Save prepared dataset
output_file = "datasets/india_accidents_severity.csv"
df.to_csv(output_file, index=False)

print("\nSeverity dataset saved successfully!")
print("Dataset shape:", df.shape)
print("Output:", output_file)
