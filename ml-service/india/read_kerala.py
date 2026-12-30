"""Step 0: read the 4,592 Kerala black spots from the government PDF into one table.

Annexure 5 has the accident counts and Annexure 6 has the positions. Both number the places the
same way. Pages are counted from 0.
"""
import re
from concurrent.futures import ProcessPoolExecutor

import pandas as pd
import pdfplumber

from sample_points import DATA

PDF = DATA / "kerala-black-spots.pdf"
COUNT_PAGES = range(165, 197)
POSITION_PAGES = range(198, 232)
COMMON = ["id", "district", "police", "station", "place", "road", "type"]


def read_pages(pages):
    rows = []
    with pdfplumber.open(PDF) as pdf:
        for page in pages:
            for table in pdf.pages[page].extract_tables():
                cells = [[re.sub(r"\s+", " ", cell or "").strip() for cell in row] for row in table]
                rows += [row for row in cells if row[0].isdigit()]
    return rows


def read_table(pages, columns):
    parts = [list(pages)[i::4] for i in range(4)]
    with ProcessPoolExecutor(4) as pool:
        rows = [row for part in pool.map(read_pages, parts) for row in part]
    table = pd.DataFrame(rows, columns=COMMON + columns)
    for column in ["id"] + columns:
        table[column] = pd.to_numeric(table[column], errors="coerce")
    return table.sort_values("id").reset_index(drop=True)


def main():
    counts = read_table(COUNT_PAGES, ["crashes", "deaths", "index"])
    places = read_table(POSITION_PAGES, ["lat", "lon", "index"])
    merged = places.merge(counts[["id", "crashes", "deaths", "index"]], on="id", suffixes=("", "_check"))
    assert len(merged) == 4592 and (merged["index"] == merged["index_check"]).all()
    (DATA / "kerala").mkdir(exist_ok=True)
    merged.drop(columns="index_check").to_csv(DATA / "kerala" / "blackspots_2021.csv", index=False)
    print(len(merged), "places")


if __name__ == "__main__":
    main()
