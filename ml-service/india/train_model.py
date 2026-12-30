"""Step 4: can a model tell accident places from ordinary road, in states it has never seen?

Three tests:
  1. News crashes: every group of states is predicted by a model trained on the other states.
  2. Police black spots in Kerala and Mohali: predicted by a model that saw no place in that state.
  3. Would police data help? Kerala districts are predicted from the other districts, and Mohali
     from the news crashes and Kerala together.
The model must beat the road type alone (highways have more accidents), or it is not worth using.
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.spatial import cKDTree
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import GroupKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from sample_points import DATA

RESULTS = Path(__file__).with_name("results.json")
ROAD_TYPE = ["road_rank", "national_ref"]
SHAPE = ROAD_TYPE + [
    "is_link", "one_way", "lanes", "roundabout", "bend_here", "bend_near", "winding",
    "junction_distance", "junctions_50", "junctions_200", "major_junction_distance",
    "bridge_distance", "road_length_200", "major_length_200", "small_length_200", "rail_crossing"]
# People who place a crash on a map use named places, bus stops and signals. These could make a
# model look better than it is, so they are only tried in a separate line.
LANDMARKS = SHAPE + ["signals_200", "crossings_200", "bus_stops_200", "place_near"]


def road_type_model():
    return make_pipeline(OneHotEncoder(handle_unknown="ignore"), LogisticRegression(alpha=1.0))


def simple_model():
    return make_pipeline(StandardScaler(), LogisticRegression(alpha=3.0, max_iter=500))


def tree_model():
    return HistGradientBoostingClassifier(
        max_iter=150, learning_rate=0.05, max_leaf_nodes=8, min_samples_leaf=60, l2_regularization=5, random_state=0)


MODELS = {
    "road_type_only": (road_type_model, ROAD_TYPE),
    "simple": (simple_model, SHAPE),
    "trees": (tree_model, SHAPE),
    "trees_with_landmarks": (tree_model, LANDMARKS),
}


def load():
    table = pd.read_csv(DATA / "features.csv")
    table = table[(table["label"] == 0) | (table["off_road"] <= 60)].copy()
    table["lanes"] = table["lanes"].fillna(0)
    # An ordinary place in Kerala or Mohali must not lie on one of the recorded black spots
    for source, file, latitude in (("kerala", "blackspots_2021.csv", 10), ("mohali", "blackspots.csv", 30.6)):
        spots = pd.read_csv(DATA / source / file).dropna(subset=["lat", "lon"])
        scale = np.array([111.2, 111.2 * np.cos(np.radians(latitude))])
        gap, _ = cKDTree(spots[["lat", "lon"]] * scale).query(table[["road_lat", "road_lon"]] * scale)
        table = table[~((table["source"] == source) & (table["label"] == 0) & (gap < 0.25))]
    # All comparison spots together weigh as much as all crash places, in each source
    for _, rows in table.groupby(["source", "label"]):
        table.loc[rows.index, "weight"] = rows["weight"] / rows["weight"].sum() * 1000
    return table.reset_index(drop=True)


def fit(name, train):
    build, columns = MODELS[name]
    model = build()
    weight = train["weight"] / train["weight"].mean()
    step = {} if name.startswith("trees") else {"logisticregression__sample_weight": weight}
    model.fit(train[columns], train["label"], **(step or {"sample_weight": weight}))
    return lambda rows: model.predict_proba(rows[columns])[:, 1]


def score(rows, value):
    return roc_auc_score(rows["label"], value, sample_weight=rows["weight"])


def score_same_type(rows, value):
    """The same score, but only between places on the same type of road."""
    total, share = 0.0, 0.0
    for _, part in rows.groupby("road_rank"):
        good, bad = part["label"] == 1, part["label"] == 0
        if good.sum() < 10 or bad.sum() < 10:
            continue
        weight = part.loc[good, "weight"].sum()
        total += weight * roc_auc_score(part["label"], value[part.index], sample_weight=part["weight"])
        share += weight
    return total / share if share else float("nan")


def crashes_in_top_roads(rows, value, share=0.2):
    """How many accident places lie on the `share` of road that a model calls the riskiest."""
    table = pd.DataFrame({
        "value": value, "road": rows["weight"].where(rows["label"] == 0, 0),
        "crash": rows["weight"].where(rows["label"] == 1, 0)})
    # Places with the same value are taken together, so that ties do not depend on their order
    sums = table.groupby("value")[["road", "crash"]].sum().sort_index(ascending=False).cumsum()
    road, crash = (np.r_[0, sums[c] / sums[c].iloc[-1]] for c in ("road", "crash"))
    return float(np.interp(share, road, crash))


def report(rows, predictions, rounds=200):
    rows = rows.reset_index(drop=True)
    predictions = {name: np.asarray(value) for name, value in predictions.items()}
    rng = np.random.default_rng(3)
    groups = rows.groupby("group").indices
    keys = list(groups)
    base = "road_type_only"
    draws = {name: [] for name in predictions}
    gains = {name: [] for name in predictions}
    for _ in range(rounds):
        pick = np.concatenate([groups[k] for k in rng.choice(keys, len(keys))])
        part = rows.iloc[pick]
        result = {name: score(part, value[pick]) for name, value in predictions.items()}
        for name in predictions:
            draws[name].append(result[name])
            gains[name].append(result[name] - result[base])
    span = lambda values: [round(float(v), 3) for v in np.percentile(values, [2.5, 97.5])]
    return {
        name: {
            "auc": round(score(rows, value), 3), "auc_95_interval": span(draws[name]),
            "gain_over_road_type_95_interval": span(gains[name]),
            "crashes_on_riskiest_fifth": round(crashes_in_top_roads(rows, value), 3),
            "auc_same_road_type": round(score_same_type(rows, value), 3),
        } for name, value in predictions.items()}


def main():
    table = load()
    news = table[table["source"] == "news"].reset_index(drop=True)

    unseen = {name: np.zeros(len(news)) for name in MODELS}
    for train, test in GroupKFold(8).split(news, groups=news["state"]):
        for name in MODELS:
            unseen[name][test] = fit(name, news.iloc[train])(news.iloc[test])
    results = {
        "news_unseen_states": {
            "crashes": int(news["label"].sum()), "ordinary_places": int((news["label"] == 0).sum()),
            "states": int(news["state"].nunique()), "models": report(news, unseen)}}

    for source, state in (("kerala", "Kerala"), ("mohali", "Punjab")):
        places = table[table["source"] == source].reset_index(drop=True)
        if places["label"].sum() < 20:
            continue
        outside = news[news["state"] != state]
        predictions = {name: fit(name, outside)(places) for name in MODELS}
        spots = places[places["label"] == 1]
        count = spots["count"].reset_index(drop=True)
        results[f"{source}_police_data"] = {
            "black_spots": len(spots), "ordinary_places": int((places["label"] == 0).sum()),
            "models": report(places, predictions),
            "rank_correlation_with_accident_count": {
                name: round(float(pd.Series(value[spots.index]).corr(count, method="spearman")), 3)
                for name, value in predictions.items()}}

    kerala = table[table["source"] == "kerala"].reset_index(drop=True)
    districts = pd.read_csv(DATA / "kerala" / "blackspots_2021.csv").set_index("id")["district"]
    unseen = {name: np.zeros(len(kerala)) for name in MODELS}
    for train, test in GroupKFold(7).split(kerala, groups=kerala["source_id"].map(districts)):
        for name in MODELS:
            unseen[name][test] = fit(name, kerala.iloc[train])(kerala.iloc[test])
    results["kerala_unseen_districts"] = {"models": report(kerala, unseen)}

    mohali = table[table["source"] == "mohali"].reset_index(drop=True)
    if len(mohali):
        both = table[(table["state"] != "Punjab")]
        results["mohali_from_news_and_kerala"] = {
            "models": report(mohali, {name: fit(name, both)(mohali) for name in MODELS})}

    text = json.dumps(results, indent=2)
    print(text)
    if "--save" in sys.argv:
        RESULTS.write_text(text + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
