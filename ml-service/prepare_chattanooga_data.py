from pathlib import Path
import pandas as pd

base = Path("datasets/chattanooga/annotatedData/bestData")

for category in ["accident", "non-accident"]:
    files = sorted((base / category).glob("*.csv"))
    usable_files = 0
    total_rows = 0

    for file in files:
        df = pd.read_csv(
            file, usecols=["date", "incident_time", "data_time"]
        )

        incident = pd.to_datetime(
            df["date"].astype(str) + " " + df["incident_time"].astype(str),
            format="mixed", errors="coerce"
        )
        reading = pd.to_datetime(
            df["date"].astype(str) + " " + df["data_time"].astype(str),
            format="mixed", errors="coerce"
        )

        reading = reading.where(
            reading <= incident + pd.Timedelta(hours=12),
            reading - pd.Timedelta(days=1)
        )

        before = (
            (reading < incident)
            & (reading >= incident - pd.Timedelta(minutes=15))
        )

        if before.any():
            usable_files += 1
            total_rows += int(before.sum())

    print(f"\n{category}")
    print("Total files:", len(files))
    print("Files with pre-incident readings:", usable_files)
    print("Pre-incident rows:", total_rows)