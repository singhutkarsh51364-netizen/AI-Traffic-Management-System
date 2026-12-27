from pathlib import Path
import pandas as pd

base = Path("datasets/chattanooga/annotatedData/bestData")

for category in ["accident", "non-accident"]:
    file = next((base / category).glob("*.csv"))
    df = pd.read_csv(file)

    print("\nCATEGORY:", category)
    print("FILE:", file.name)
    print("SHAPE:", df.shape)
    print("Incident time:", df["incident_time"].iloc[0])
    print("First data time:", df["data_time"].iloc[0])
    print("Last data time:", df["data_time"].iloc[-1])

    sensors = [
        c for c in df.columns
        if c.startswith(("speed (", "volume (", "occupancy ("))
    ]

    missing = df[sensors].isna().sum()
    print("\nSensor columns with missing values:")
    print(missing[missing > 0].to_string())