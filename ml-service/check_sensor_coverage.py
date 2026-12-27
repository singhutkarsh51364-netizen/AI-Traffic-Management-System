from pathlib import Path
import pandas as pd

base = Path("datasets/chattanooga/annotatedData/bestData")

for category in ["accident", "non-accident"]:
    files = sorted((base / category).glob("*.csv"))
    missing_center = 0

    for file in files:
        cols = ["speed (i)", "volume (i)", "occupancy (i)"]
        df = pd.read_csv(file, usecols=cols)

        if df[cols].isna().all().all():
            missing_center += 1

    print(f"\n{category}")
    print("Total files:", len(files))
    print("Files with all center readings missing:", missing_center)