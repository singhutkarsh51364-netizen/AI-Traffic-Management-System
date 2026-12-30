"""Step 2: read the roads around every point from OpenStreetMap (Overpass API).

Run it as "fetch_roads.py 0 2" and "fetch_roads.py 1 2" to use the two connections that the
free public server allows for one person, never more. Finished parts are kept, so the script
can be stopped and started again.
"""
import gzip
import json
import random
import sys
import time

import pandas as pd
import requests

from sample_points import DATA

URL = "https://overpass-api.de/api/interpreter"
RADIUS = 350
BATCH = 200
ROADS = ("motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|"
         "tertiary|tertiary_link|unclassified|residential|living_street")
OUT = DATA / "osm"


def build_query(points):
    around = [f"(around:{RADIUS},{lat:.6f},{lon:.6f})" for lat, lon in points]
    ways = "".join(f'way{a}["highway"~"^({ROADS})$"];' for a in around)
    nodes = "".join(
        f'node{a}["highway"~"^(traffic_signals|crossing|bus_stop)$"];'
        f'node{a}["railway"="level_crossing"];node{a}["place"];' for a in around)
    return f"[out:json][timeout:60][maxsize:67108864];({ways});out geom qt;({nodes});out qt;"


def fetch(query):
    for wait in (10, 30, 60, 120, 240):
        try:
            response = requests.post(
                URL, data={"data": query}, timeout=180,
                headers={"User-Agent": "road-risk-student-project/1.0"})
            if response.status_code == 200:
                result = response.json()
                if "remark" not in result:
                    return result["elements"]
                print("  remark:", result["remark"][:100], flush=True)
            else:
                print("  status", response.status_code, flush=True)
        except (requests.RequestException, ValueError) as error:
            print("  ", type(error).__name__, flush=True)
        time.sleep(wait)
    raise SystemExit("The map server is busy. Run this again later; finished parts are kept.")


def main(worker, workers):
    OUT.mkdir(exist_ok=True)
    points = pd.read_csv(DATA / "points.csv", index_col="point")
    # A fixed mixed order, so that a part of the work already covers all of India
    starts = list(range(0, len(points), BATCH))
    random.Random(1).shuffle(starts)
    for start in starts:
        file = OUT / f"{start:06d}.json.gz"
        if file.exists() or start // BATCH % workers != worker:
            continue
        began = time.time()
        part = points.iloc[start:start + BATCH]
        elements = fetch(build_query(part[["lat", "lon"]].to_numpy()))
        data = gzip.compress(json.dumps(elements).encode())
        file.write_bytes(data)
        print(f"{start}: {len(elements)} items, {len(data) // 1024} KB, {time.time() - began:.1f} s", flush=True)
        time.sleep(3)


if __name__ == "__main__":
    main(*(int(value) for value in sys.argv[1:3] or (0, 1)))
