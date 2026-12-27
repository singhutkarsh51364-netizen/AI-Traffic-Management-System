from pathlib import Path
import pandas as pd

base = Path("datasets/chattanooga/annotatedData/bestData")
records = []

for category, label in [("accident", 1), ("non-accident", 0)]:
    files = sorted((base / category).glob("*.csv"))

    for file in files:
        df = pd.read_csv(file)

        incident = pd.to_datetime(
            df["date"].astype(str) + " " +
            df["incident_time"].astype(str),
            format="mixed", errors="coerce"
        )

        reading = pd.to_datetime(
            df["date"].astype(str) + " " +
            df["data_time"].astype(str),
            format="mixed", errors="coerce"
        )

        reading = reading.where(
            reading <= incident + pd.Timedelta(hours=12),
            reading - pd.Timedelta(days=1)
        )

        before = df.loc[
            (reading < incident) &
            (reading >= incident - pd.Timedelta(minutes=15))
        ]

        if before.empty:
            continue

        sensors = [
            c for c in df.columns
            if c.startswith(("speed (", "volume (", "occupancy ("))
        ]

        means = before[sensors].apply(
            pd.to_numeric, errors="coerce"
        ).mean()

        record = means.to_dict()
        record["road"] = df["road"].iloc[0]
        record["mile"] = df["mile"].iloc[0]
        record["label"] = label
        records.append(record)

    print("Finished:", category, flush=True)

result = pd.DataFrame(records)
output = Path("datasets/chattanooga_training.csv")
result.to_csv(output, index=False)

print("\nDataset shape:", result.shape)
print("\nLabel counts:")
print(result["label"].value_counts())
print("\nSaved to:", output)