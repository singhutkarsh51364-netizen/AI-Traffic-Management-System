import pandas as pd
import numpy as np
from pathlib import Path
import re

# ==========================================
# 1. PATHS
# ==========================================

BASE_DIR = Path(__file__).resolve().parent

DATA_DIR = (
    BASE_DIR
    / "datasets"
    / "chattanooga"
    / "annotatedData"
    / "bestData"
)

OUTPUT_FILE = (
    BASE_DIR
    / "datasets"
    / "chattanooga_features.csv"
)

invalid_values_removed = 0

# ==========================================
# 2. SENSOR VALUE CLEANING
# ==========================================

def clean_sensor_values(series, metric):
    """
    Mark invalid readings as missing.
    These are provisional limits, not official
    sensor specifications.
    """

    global invalid_values_removed

    values = pd.to_numeric(series, errors="coerce")
    original_valid = values.notna()

    values = values.replace(
        [np.inf, -np.inf], np.nan
    )

    limits = {
        "speed": (0, 200),
        "occupancy": (0, 100),
        "volume": (0, 100)
    }

    lower, upper = limits[metric]

    values = values.where(
        (values >= lower) & (values <= upper)
    )

    invalid_values_removed += int(
        (original_valid & values.isna()).sum()
    )

    return values


# ==========================================
# 3. TIME CONVERSION
# ==========================================

def to_seconds(value):
    parts = str(value).strip().split(":")

    if len(parts) == 2:
        hours, minutes = map(int, parts)
        seconds = 0
    elif len(parts) == 3:
        hours, minutes, seconds = map(float, parts)
    else:
        raise ValueError(f"Invalid time format: {value}")

    return hours * 3600 + minutes * 60 + seconds


# ==========================================
# 4. PROCESS ONE CSV FILE
# ==========================================

def process_file(file_path, label):
    df = pd.read_csv(file_path)

    required_columns = [
        "incident_time", "data_time", "road", "mile"
    ]

    if df.empty or not all(
        column in df.columns for column in required_columns
    ):
        return None

    incident_seconds = to_seconds(
        df["incident_time"].iloc[0]
    )

    data_seconds = df["data_time"].apply(to_seconds)

    # Handle midnight correctly.
    delta = (
        (data_seconds - incident_seconds + 43200)
        % 86400
    ) - 43200

    mask = (delta >= -900) & (delta < 0)

    df = df.loc[mask].copy()
    delta = delta.loc[mask]

    if df.empty:
        return None

    # ======================================
    # 5. IDENTIFY AND CLEAN SENSOR COLUMNS
    # ======================================

    sensor_columns = {}

    for column in df.columns:
        match = re.match(
            r"^(speed|volume|occupancy)\s*\(i\s*([+-]\s*\d+)?\s*\)$",
            column.strip().lower()
        )

        if match:
            metric = match.group(1)
            offset_text = match.group(2)

            offset = (
                0 if offset_text is None
                else int(offset_text.replace(" ", ""))
            )

            sensor_columns[(metric, offset)] = column

    if not sensor_columns:
        return None

    for (metric, offset), column in sensor_columns.items():
        df[column] = clean_sensor_values(df[column], metric)

    # ======================================
    # 6. CREATE TIME WINDOWS
    # ======================================

    first_window = df.loc[
        (delta >= -900) & (delta < -600)
    ]

    last_window = df.loc[
        (delta >= -300) & (delta < 0)
    ]

    # ======================================
    # 7. CREATE FEATURES
    # ======================================

    result = {
        "road": df["road"].iloc[0],
        "mile": df["mile"].iloc[0],
        "label": label
    }

    for (metric, offset), column in sensor_columns.items():
        early = first_window[column].dropna()
        late = last_window[column].dropna()
        all_values = df[column].dropna()

        early_mean = early.mean() if len(early) else np.nan
        late_mean = late.mean() if len(late) else np.nan

        prefix = f"{metric}_i{offset}"

        result[f"{prefix}_early_mean"] = early_mean
        result[f"{prefix}_late_mean"] = late_mean

        result[f"{prefix}_change"] = (
            late_mean - early_mean
            if pd.notna(early_mean) and pd.notna(late_mean)
            else np.nan
        )

        result[f"{prefix}_std"] = all_values.std()

    return result


# ==========================================
# 8. BUILD COMPLETE DATASET
# ==========================================

def main():
    global invalid_values_removed
    invalid_values_removed = 0
    records = []

    folders = [
        ("accident", 1),
        ("non-accident", 0)
    ]

    for folder_name, label in folders:
        folder = DATA_DIR / folder_name

        if not folder.exists():
            print("Missing folder:", folder)
            continue

        files = sorted(
            file for file in folder.glob("*.csv")
            if not file.name.startswith("._")
        )

        print(f"\nProcessing {folder_name}: {len(files)} files")

        for index, file_path in enumerate(files, start=1):
            try:
                result = process_file(file_path, label)

                if result is not None:
                    records.append(result)

            except Exception as error:
                print("Skipped:", file_path.name, "|", error)

            if index % 500 == 0:
                print("Processed:", index)

    if not records:
        print("No records were created.")
        return

    output = pd.DataFrame(records)
    output.replace([np.inf, -np.inf], np.nan, inplace=True)

    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    output.to_csv(OUTPUT_FILE, index=False)

    # ======================================
    # 9. DATA QUALITY REPORT
    # ======================================

    print("\nCLEAN FEATURE DATASET CREATED")
    print("Dataset shape:", output.shape)

    print("\nLabel distribution:")
    print(output["label"].value_counts().sort_index())

    print("\nInvalid sensor values removed:", invalid_values_removed)

    volume_columns = [
        column for column in output.columns
        if column.startswith("volume_")
        and column.endswith("_early_mean")
    ]

    if volume_columns:
        print("\nMissing early volume fraction by label:")
        print(
            output.groupby("label")[volume_columns]
            .apply(lambda group: group.isna().mean().mean())
            .to_string()
        )

        print("\nEarly volume feature statistics:")
        print(
            output[volume_columns].describe().round(3).to_string()
        )

    print("\nTotal missing values:", output.isna().sum().sum())
    print("\nSaved to:", OUTPUT_FILE)


if __name__ == "__main__":
    main()