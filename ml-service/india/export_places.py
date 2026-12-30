"""Makes the two small map files with real accident places for the website.

The news file comes from a CC BY 4.0 dataset and names its source in the app. The Kerala
and Mohali files stay out of Git, because the reports do not state their terms of use.
Ages and other details about people are left out on purpose.
"""
import json
from pathlib import Path

import pandas as pd

from sample_points import DATA

OUT = Path(__file__).resolve().parents[2] / "frontend" / "public" / "places"
PRIORITY_INDEX = 78  # The report's own limit for a priority black spot


def save(name, rows):
    OUT.mkdir(parents=True, exist_ok=True)
    text = "[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows) + "\n]\n"
    (OUT / name).write_text(text, encoding="utf-8", newline="\n")
    print(name, len(rows), "places,", len(text.encode()) // 1024, "KB")


def main():
    news = pd.read_excel(DATA / "News Crashes.xlsx")
    news.columns = news.columns.str.strip()
    position = news["LatLong"].str.split(",", expand=True).astype(float).round(5)
    month = pd.to_datetime(news["Article Date"]).dt.strftime("%Y-%m")
    save("news-crashes.json", [
        [lat, lon, " ".join(place.split()), when, int(killed)]
        for lat, lon, place, when, killed in zip(
            position[0], position[1], news["Location"], month, news["Killed"])])

    spots = pd.read_csv(DATA / "kerala" / "blackspots_2021.csv").dropna(subset=["lat", "lon", "crashes"])
    save("kerala-black-spots.json", [
        [round(s.lat, 5), round(s.lon, 5), s.place, int(s.crashes), int(s.deaths), int(s.index_value >= PRIORITY_INDEX)]
        for s in spots.rename(columns={"index": "index_value"}).itertuples(index=False)])

    mohali = pd.read_csv(DATA / "mohali" / "blackspots.csv")
    save("mohali-black-spots.json", [
        [round(s.lat, 5), round(s.lon, 5), s.place, int(s.crashes), int(s.deaths)]
        for s in mohali.itertuples(index=False)])


if __name__ == "__main__":
    main()
