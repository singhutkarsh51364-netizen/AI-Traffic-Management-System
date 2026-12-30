"""Step 3: describe the road at every point: type, bends, junctions, bridges and surroundings.

Crash places are moved to the nearest road. A comparison spot is a random place on the roads
near its point. Its weight is the length of road there, so that all kilometres of road
count the same.
"""
import gzip
import json
import math
from collections import Counter
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import pandas as pd

from fetch_roads import BATCH, OUT
from sample_points import DATA

INNER = 150      # comparison spots are drawn inside this radius
NEAR = 200       # surroundings are measured in this radius
CLASSES = ["living_street", "residential", "unclassified", "tertiary", "secondary", "primary", "trunk", "motorway"]


def to_metres(lat, lon, centre):
    scale = 111195.0
    return np.column_stack([
        (np.asarray(lon) - centre[1]) * scale * math.cos(math.radians(centre[0])),
        (np.asarray(lat) - centre[0]) * scale])


def nearest_on_lines(point, a, b):
    d = b - a
    squared = (d ** 2).sum(1)
    share = np.clip(((point - a) * d).sum(1) / np.where(squared == 0, 1, squared), 0, 1)
    close = a + share[:, None] * d
    return np.hypot(*(close - point).T), close


def cut_to_circle(a, b, radius):
    """Share of every line piece that lies inside a circle around 0,0."""
    d = b - a
    aa, bb, cc = (d ** 2).sum(1), 2 * (a * d).sum(1), (a ** 2).sum(1) - radius ** 2
    root = bb ** 2 - 4 * aa * cc
    ok = (root > 0) & (aa > 0)
    safe = np.where(ok, root, 0) ** 0.5
    aa = np.where(aa > 0, aa, 1)
    low, high = np.clip((-bb - safe) / (2 * aa), 0, 1), np.clip((-bb + safe) / (2 * aa), 0, 1)
    return np.where(ok, low, 0), np.where(ok, high, 0)


def joined_line(way, ways, ends):
    """The way with the straightest next way at both ends, so that bends are not cut off."""
    line, ids = way["xy"], {way["id"]}
    for side in (0, 1):
        node = way["nodes"][-1 if side else 0]
        tip = line[-1] - line[-2] if side else line[0] - line[1]
        best, best_turn = None, 45
        for other in ends.get(node, []):
            if other["id"] in ids:
                continue
            xy = other["xy"] if other["nodes"][0] == node else other["xy"][::-1]
            step = xy[1] - xy[0]
            turn = abs(math.degrees(math.atan2(tip[0] * step[1] - tip[1] * step[0], tip @ step)))
            if turn < best_turn:
                best, best_turn = xy, turn
        if best is not None:
            line = np.vstack([line, best[1:]]) if side else np.vstack([best[::-1], line[1:]])
    return line


def bend_features(line, spot):
    steps = np.hypot(*np.diff(line, axis=0).T)
    keep = np.r_[True, steps > 0]
    line = line[keep]
    if len(line) < 2:
        return 0.0, 0.0, 1.0
    along = np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))]
    distance, close = nearest_on_lines(spot, line[:-1], line[1:])
    i = distance.argmin()
    here = along[i] + np.hypot(*(close[i] - line[i]))
    at = lambda s: np.column_stack([np.interp(s, along, line[:, k]) for k in (0, 1)])

    centre = np.arange(max(43, here - 200), min(along[-1] - 43, here + 200) + 1, 10)
    if len(centre) == 0:
        return 0.0, 0.0, 1.0
    def heading(s):
        d = at(s + 8) - at(s - 8)
        return np.arctan2(d[:, 1], d[:, 0])
    turn = np.degrees(np.abs((heading(centre + 35) - heading(centre - 35) + np.pi) % (2 * np.pi) - np.pi))
    close_by = np.abs(centre - here) <= 60
    low, high = max(0, here - 200), min(along[-1], here + 200)
    straight = np.hypot(*(at(np.array([high])) - at(np.array([low])))[0])
    return float(turn[close_by].max(initial=0)), float(turn.max()), float((high - low) / max(straight, 1))


def number(text, default=np.nan):
    try:
        return float(str(text).split(";")[0].split()[0])
    except (ValueError, IndexError):
        return default


def describe(row, elements, rng):
    centre = (row.lat, row.lon)
    ways, signs = [], []
    margin = 0.0045
    for item in elements:
        if item["type"] == "way":
            box = item["bounds"]
            if (box["minlat"] > row.lat + margin or box["maxlat"] < row.lat - margin
                    or box["minlon"] > row.lon + margin or box["maxlon"] < row.lon - margin):
                continue
            shape = item["geometry"]
            if len(shape) < 2:
                continue
            xy = to_metres([p["lat"] for p in shape], [p["lon"] for p in shape], centre)
            ways.append({"id": item["id"], "xy": xy, "nodes": item["nodes"], "tags": item["tags"]})
        elif abs(item["lat"] - row.lat) < margin and abs(item["lon"] - row.lon) < margin:
            signs.append((to_metres([item["lat"]], [item["lon"]], centre)[0], item["tags"]))
    if not ways:
        return None

    a = np.vstack([w["xy"][:-1] for w in ways])
    b = np.vstack([w["xy"][1:] for w in ways])
    owner = np.repeat(np.arange(len(ways)), [len(w["xy"]) - 1 for w in ways])
    lengths = np.hypot(*(b - a).T)

    if row.label:
        distance, close = nearest_on_lines(np.zeros(2), a, b)
        i = distance.argmin()
        spot, off_road, weight = close[i], distance[i], 1.0
    else:
        low, high = cut_to_circle(a, b, INNER)
        inside = (high - low) * lengths
        weight = inside.sum()
        if weight < 1:
            return None
        i = rng.choice(len(a), p=inside / weight)
        spot, off_road = a[i] + rng.uniform(low[i], high[i]) * (b[i] - a[i]), 0.0
    way = ways[owner[i]]
    tags = way["tags"]
    kind = tags["highway"].replace("_link", "")

    ends = {}
    for w in ways:
        for node in {w["nodes"][0], w["nodes"][-1]}:
            ends.setdefault(node, []).append(w)
    # A junction is a node where at least three road arms meet
    arms, places, top = Counter(), {}, {}
    for w in ways:
        rank = CLASSES.index(w["tags"]["highway"].replace("_link", ""))
        for k, node in enumerate(w["nodes"]):
            arms[node] += 1 if k in (0, len(w["nodes"]) - 1) else 2
            places[node] = w["xy"][k]
            top.setdefault(node, []).append(rank)
    junctions = [n for n, count in arms.items() if count >= 3]
    gaps = np.array([np.hypot(*(places[n] - spot)) for n in junctions])
    major = np.array([sorted(top[n])[-2] >= 3 if len(top[n]) > 1 else False for n in junctions], dtype=bool)

    low, high = cut_to_circle(a - spot, b - spot, NEAR)
    around = (high - low) * lengths
    ranks = np.array([CLASSES.index(ways[o]["tags"]["highway"].replace("_link", "")) for o in owner])
    bridges = np.array(["bridge" in ways[o]["tags"] and ways[o]["tags"]["bridge"] != "no" for o in owner])
    distance, _ = nearest_on_lines(spot, a, b)
    sign_near = lambda key, value, radius: sum(
        1 for xy, t in signs if (t.get(key) == value if value else key in t) and np.hypot(*(xy - spot)) <= radius)
    bend_here, bend_near, winding = bend_features(joined_line(way, ways, ends), spot)
    lat = row.lat + spot[1] / 111195.0
    lon = row.lon + spot[0] / (111195.0 * math.cos(math.radians(row.lat)))
    ref = tags.get("ref", "")
    of_type = [distance_of(ways, w, np.zeros(2)) for w in range(len(ways))
               if row.road_type == "NH" and ways[w]["tags"].get("ref", "").upper().startswith(("NH", "NE"))]

    return {
        "point": row.Index, "road_lat": lat, "road_lon": lon, "off_road": off_road, "weight": weight,
        "road_rank": CLASSES.index(kind), "national_ref": int(ref.upper().startswith(("NH", "NE"))),
        "off_national": min(of_type, default=np.nan),
        "is_link": int(tags["highway"].endswith("_link")), "one_way": int(tags.get("oneway") in ("yes", "1", "-1")),
        "lanes": number(tags.get("lanes")), "speed_limit": number(tags.get("maxspeed")),
        "roundabout": int(tags.get("junction") in ("roundabout", "circular")),
        "bend_here": bend_here, "bend_near": bend_near, "winding": min(winding, 3),
        "junction_distance": min(gaps.min(initial=350), 350),
        "junctions_50": int((gaps <= 50).sum()), "junctions_200": int((gaps <= NEAR).sum()),
        "major_junction_distance": min(gaps[major].min(initial=350), 350),
        "bridge_distance": min(distance[bridges].min(initial=350), 350),
        "road_length_200": around.sum(), "major_length_200": around[ranks >= 4].sum(),
        "small_length_200": around[ranks <= 1].sum(),
        "signals_200": sign_near("highway", "traffic_signals", NEAR), "crossings_200": sign_near("highway", "crossing", NEAR),
        "bus_stops_200": sign_near("highway", "bus_stop", NEAR), "rail_crossing": sign_near("railway", "level_crossing", NEAR),
        "place_near": int(sign_near("place", None, 350) > 0),
    }


def distance_of(ways, index, point):
    xy = ways[index]["xy"]
    return nearest_on_lines(point, xy[:-1], xy[1:])[0].min()


def read_part(start):
    file = OUT / f"{start:06d}.json.gz"
    if not file.exists():
        return []
    elements = json.loads(gzip.decompress(file.read_bytes()))
    points = pd.read_csv(DATA / "points.csv", index_col="point").iloc[start:start + BATCH]
    rng = np.random.default_rng(start)
    return [r for r in (describe(row, elements, rng) for row in points.itertuples()) if r]


def main():
    points = pd.read_csv(DATA / "points.csv", index_col="point")
    with ProcessPoolExecutor(4) as pool:
        rows = [r for part in pool.map(read_part, range(0, len(points), BATCH)) for r in part]
    table = points.join(pd.DataFrame(rows).set_index("point"), how="inner")
    table.to_csv(DATA / "features.csv")
    print(table.groupby(["source", "label"]).size())


if __name__ == "__main__":
    main()
