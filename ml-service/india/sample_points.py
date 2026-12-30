"""Step 1: choose the places to look up on OpenStreetMap.

Crash places come from the IIT Delhi news list (all India) and the Kerala black spot
list. For every one, comparison spots are drawn 3 to 10 km away, so that a model cannot
win just by knowing which cities a newspaper writes about.
"""
from pathlib import Path

import numpy as np
import pandas as pd

DATA = Path(__file__).resolve().parents[1] / "datasets" / "india_crashes"
CONTROLS = 3
KERALA_SAMPLE = 1000


def load_news():
    news = pd.read_excel(DATA / "News Crashes.xlsx")
    news.columns = news.columns.str.strip()
    position = news["LatLong"].str.split(",", expand=True).astype(float)
    state = news["State"].str.strip().replace({"Chhatisgarh": "Chhattisgarh"})
    return pd.DataFrame({
        "source": "news", "source_id": news["S. No."], "state": state,
        "lat": position[0], "lon": position[1],
        "road_type": news["Road Type"].str.strip(), "count": 1,
    })


def load_kerala():
    spots = pd.read_csv(DATA / "kerala" / "blackspots_2021.csv").dropna(subset=["lat", "lon", "crashes"])
    kinds = {"national highway": "NH", "state highway": "SH"}
    return pd.DataFrame({
        "source": "kerala", "source_id": spots["id"], "state": "Kerala",
        "lat": spots["lat"], "lon": spots["lon"],
        "road_type": spots["type"].str.lower().map(kinds).fillna("OR"), "count": spots["crashes"],
    })


def main():
    rng = np.random.default_rng(7)
    crashes = pd.concat(
        [load_news(), load_kerala().sample(KERALA_SAMPLE, random_state=7)], ignore_index=True)
    crashes["group"] = crashes.index
    crashes["label"] = 1

    controls = crashes.loc[crashes.index.repeat(CONTROLS)].reset_index(drop=True)
    distance = rng.uniform(3, 10, len(controls))
    bearing = rng.uniform(0, 2 * np.pi, len(controls))
    controls["lat"] += distance * np.cos(bearing) / 111.2
    controls["lon"] += distance * np.sin(bearing) / (111.2 * np.cos(np.radians(controls["lat"])))
    controls["label"] = 0
    controls["count"] = 0

    points = pd.concat([crashes, controls], ignore_index=True)
    # Neighbours together make small, quick map queries
    points = points.sort_values(["group", "label"]).reset_index(drop=True)
    points.index.name = "point"
    points.to_csv(DATA / "points.csv")
    print(points.groupby(["source", "label"]).size())


if __name__ == "__main__":
    main()
