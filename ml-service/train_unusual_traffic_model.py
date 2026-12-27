"""
Experimental: does unusual traffic come before an accident?

Data: Chattanooga, USA motorway sensors (datasets/chattanooga, "allData").
Every accident comes with about 24 comparison days: the same place, weekday
and time, but no accident. So place and time cannot separate the two classes.
What can differ is how unusual the traffic was, compared with those other days.

This script
  1. reads sensor data that ends 5 minutes BEFORE the reported accident time,
  2. compares each day with the usual (median) traffic on the other days,
  3. keeps every accident and its comparison days on one side of the split,
  4. tests once on accidents that were not used for training.

It is not used by the map, the risk colours or the alerts.
Run:  venv\\Scripts\\python.exe train_unusual_traffic_model.py
"""
import json
import warnings
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, roc_auc_score
from sklearn.model_selection import GroupKFold, GroupShuffleSplit
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

BASE = Path(__file__).resolve().parent
DATA = BASE / "datasets" / "chattanooga" / "annotatedData" / "allData"
MODEL_FILE = BASE / "unusual_traffic_model.pkl"
RESULTS_FILE = BASE / "unusual_traffic_results.json"

METRICS = ["speed", "volume", "occupancy"]
LIMITS = {"speed": 120, "volume": 100, "occupancy": 100}  # larger is a sensor fault
ZONES = {  # sensor positions i-5 ... i+5 around the accident
    "far_before": [0, 1, 2], "before": [3, 4], "at": [5],
    "after": [6, 7], "far_after": [8, 9, 10],
}
ROWS_BEFORE = 30  # readings every 30 seconds, starting 15 minutes before
GAP_ROWS = 10     # leave out the last 5 minutes
ALERT_SHARE = 0.10


def read_file(job):
    path, label = job
    table = pd.read_csv(path)
    first = table.iloc[0]
    columns = [f"{m} (i{o})" for o in
               ["-5", "-4", "-3", "-2", "-1", "", "+1", "+2", "+3", "+4", "+5"]
               for m in METRICS]
    values = (table[columns].iloc[:ROWS_BEFORE]
              .apply(pd.to_numeric, errors="coerce").to_numpy("float32")
              .reshape(ROWS_BEFORE, 11, 3).copy())
    for k, metric in enumerate(METRICS):
        v = values[..., k]
        values[..., k] = np.where((v < 0) | (v > LIMITS[metric]), np.nan, v)
    # The "date" column is always the date of the accident being compared with.
    # The real date of a comparison day is only in its file name.
    info = {"road": first["road"], "mile": first["mile"], "accident_date": first["date"],
            "time": first["incident_time"], "label": label}
    return info, values


def load():
    jobs = [(f, label) for folder, label in [("accident", 1), ("non-accident", 0)]
            for f in sorted((DATA / folder).glob("*.csv")) if not f.name.startswith("._")]
    with ProcessPoolExecutor() as pool:
        rows = list(pool.map(read_file, jobs, chunksize=100))
    info = pd.DataFrame([r[0] for r in rows])
    values = np.stack([r[1] for r in rows])
    info["case"] = info.groupby(["road", "mile", "accident_date", "time"]).ngroup()
    keep = (info.groupby("case")["label"].transform("sum") == 1).to_numpy()
    return info[keep].reset_index(drop=True), values[keep]


def split_groups(info):
    """Put cases that could share sensor readings (road, weekday, close time) together."""
    cases = info.drop_duplicates("case")[["case", "road", "accident_date", "time"]].copy()
    clock = pd.to_datetime(cases["time"], format="%H:%M")
    cases["minute"] = clock.dt.hour * 60 + clock.dt.minute
    cases["weekday"] = pd.to_datetime(cases["accident_date"], format="mixed").dt.day_of_week
    cases = cases.sort_values(["road", "weekday", "minute"])
    new = ((cases["road"] != cases["road"].shift())
           | (cases["weekday"] != cases["weekday"].shift())
           | (cases["minute"].diff() > 30))
    cases["group"] = new.cumsum()
    return info["case"].map(cases.set_index("case")["group"]).to_numpy()


def make_features(values, case, gap_rows):
    end = ROWS_BEFORE - gap_rows
    windows = [(start, start + 10) for start in range(0, end, 10)]
    f = {}
    for zone, sensors in ZONES.items():
        part = values[:, :end][:, :, sensors]
        for k, metric in enumerate(METRICS):
            for w, (a, b) in enumerate(windows):
                f[f"{metric}_{zone}_w{w}"] = np.nanmean(part[:, a:b, :, k], axis=(1, 2))
        f[f"speed_std_{zone}"] = np.nanmean(np.nanstd(part[..., 0], axis=1), axis=1)
        f[f"speed_min_{zone}"] = np.nanmin(part[..., 0], axis=(1, 2))
    f["speed_all"] = np.nanmean(values[:, :end, :, 0], axis=(1, 2))
    f["occupancy_all"] = np.nanmean(values[:, :end, :, 2], axis=(1, 2))
    f["speed_gap"] = f["speed_before_w1"] - f["speed_after_w1"]
    now = pd.DataFrame(f)

    # Difference from the median of the OTHER days. Labels are not used here.
    v = now.to_numpy()
    difference = np.full_like(v, np.nan)
    for c in np.unique(case):
        days = np.where(case == c)[0]
        for j, i in enumerate(days):
            difference[i] = v[i] - np.nanmedian(v[np.delete(days, j)], axis=0)
    return pd.DataFrame(difference, columns=now.columns)


def earlier_features(values):
    """The features of the earlier XGBoost model, for a fair comparison."""
    f = {}
    for s in range(11):
        for k in range(3):
            v = values[:, :, s, k]
            early, late = np.nanmean(v[:, :10], axis=1), np.nanmean(v[:, 20:], axis=1)
            f |= {f"{s}{k}e": early, f"{s}{k}l": late, f"{s}{k}c": late - early,
                  f"{s}{k}s": np.nanstd(v, axis=1)}
    return pd.DataFrame(f)


def new_model():
    return make_pipeline(SimpleImputer(strategy="median"), StandardScaler(),
                         LogisticRegression(alpha=1 / 0.003, max_iter=2000))


def earlier_model():
    return XGBClassifier(n_estimators=500, max_depth=4, learning_rate=0.03, subsample=0.8,
                         colsample_bytree=0.8, min_child_weight=3, reg_lambda=5,
                         scale_pos_weight=25, tree_method="hist", random_state=42)


def evaluate(features, y, case, group, dev, test, build):
    x = features.to_numpy("float32")
    held_out = np.zeros(len(dev))
    for a, b in GroupKFold(5, shuffle=True, random_state=0).split(dev, y[dev], group[dev]):
        held_out[b] = build().fit(x[dev[a]], y[dev[a]]).predict_proba(x[dev[b]])[:, 1]
    limit = float(np.quantile(held_out, 1 - ALERT_SHARE))  # chosen without the test set

    model = build().fit(x[dev], y[dev])
    score, truth, cases = model.predict_proba(x[test])[:, 1], y[test], case[test]
    rng, rows = np.random.default_rng(0), [np.where(cases == c)[0] for c in np.unique(cases)]
    boot = []
    for _ in range(1000):
        i = np.concatenate([rows[k] for k in rng.integers(0, len(rows), len(rows))])
        boot.append((roc_auc_score(truth[i], score[i]), average_precision_score(truth[i], score[i])))
    low, high = np.percentile(boot, [2.5, 97.5], axis=0)
    alert = score >= limit
    hits = int((alert & (truth == 1)).sum())
    return model, limit, {
        "cross_validation_auc": round(roc_auc_score(y[dev], held_out), 3),
        "test_auc": round(roc_auc_score(truth, score), 3),
        "test_auc_95_interval": [round(low[0], 3), round(high[0], 3)],
        "test_average_precision": round(average_precision_score(truth, score), 4),
        "test_average_precision_95_interval": [round(low[1], 4), round(high[1], 4)],
        "alerts": int(alert.sum()), "correct_alerts": hits,
        "precision": round(hits / max(int(alert.sum()), 1), 4),
        "recall": round(hits / int(truth.sum()), 4),
    }


def main():
    warnings.filterwarnings("ignore", category=RuntimeWarning)
    info, values = load()
    y, case, group = info["label"].to_numpy(), info["case"].to_numpy(), split_groups(info)
    dev, test = next(GroupShuffleSplit(1, test_size=0.25, random_state=2027).split(y, y, group))
    assert not set(group[dev]) & set(group[test])

    features = make_features(values, case, GAP_ROWS)
    model, limit, main_result = evaluate(features, y, case, group, dev, test, new_model)
    results = {
        "status": "Experimental. Not used by the map or alerts.",
        "data": "Chattanooga, USA, Nov 2020 to Apr 2021. Not Indian roads.",
        "train_accidents": int(y[dev].sum()), "train_rows": len(dev),
        "test_accidents": int(y[test].sum()), "test_rows": len(test),
        "chance_auc": 0.5, "chance_average_precision": round(float(y[test].mean()), 4),
        "new_model_stops_5_minutes_before": main_result,
        "new_model_up_to_reported_time": evaluate(
            make_features(values, case, 0), y, case, group, dev, test, new_model)[2],
        "earlier_xgboost_recipe_up_to_reported_time": evaluate(
            earlier_features(values), y, case, group, dev, test, earlier_model)[2],
    }
    joblib.dump({"model": model, "feature_columns": list(features.columns),
                 "alert_limit": limit, "model_version": "unusual_traffic_v1",
                 "gap_minutes": 5, "experimental": True}, MODEL_FILE)
    RESULTS_FILE.write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
