
import pandas as pd
from pathlib import Path

base = Path("datasets/chattanooga/annotatedData/allData")

folders = ["accident", "non-accident"]

for folder in folders:
    folder_path = base / folder

    files = list(folder_path.glob("*.csv"))

    print("\n===================================")
    print("FOLDER:", folder)
    print("TOTAL CSV FILES:", len(files))
    print("===================================")

    if not files:
        continue

    sample_file = files[0]

    df = pd.read_csv(sample_file)

    print("\nSAMPLE FILE:", sample_file.name)
    print("\nCOLUMNS:")
    print(df.columns.tolist())

    print("\nDATA TYPES:")
    print(df.dtypes)

    print("\nFIRST 5 ROWS:")
    print(df.head().to_string())

    print("\nMISSING VALUES:")
    print(df.isnull().sum())
with open("chattanooga_inspection.txt", "w", encoding="utf-8") as f:
    for folder in folders:
        folder_path = base / folder
        files = list(folder_path.glob("*.csv"))

        f.write(f"\nFOLDER: {folder}\n")
        f.write(f"TOTAL FILES: {len(files)}\n")

        if files:
            df = pd.read_csv(files[0])
            f.write(f"\nCOLUMNS:\n{df.columns.tolist()}\n")
            f.write(f"\nFIRST 5 ROWS:\n{df.head().to_string()}\n")
            f.write(f"\nDATA TYPES:\n{df.dtypes.to_string()}\n")

print("Inspection saved to chattanooga_inspection.txt")