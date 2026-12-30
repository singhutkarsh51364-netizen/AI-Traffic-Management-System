"""Step 0: read the 92 police black spots of Mohali (SAS Nagar) from the PDF into one table."""
import re

import pandas as pd
import pdfplumber

from sample_points import DATA

COLUMNS = ["id", "place", "station", "type", "lat", "lon", "y2016", "y2017", "y2018",
           "deaths", "serious", "minor", "score", "rank"]


def main():
    rows = []
    with pdfplumber.open(DATA / "mohali" / "report.pdf") as pdf:
        for page in pdf.pages[42:49]:
            for table in page.extract_tables():
                for row in table:
                    cells = [re.sub(r"\s+", " ", cell or "").strip() for cell in row]
                    if cells[0].isdigit():
                        rows.append(cells)
                    elif rows and cells[1] and not cells[4]:
                        rows[-1][1] += " " + cells[1]  # A name that continues on the next page
    table = pd.DataFrame(rows, columns=COLUMNS)
    for column in COLUMNS[4:]:
        table[column] = pd.to_numeric(table[column])
    table["crashes"] = table[["y2016", "y2017", "y2018"]].sum(axis=1)
    assert len(table) == 92 and table["lat"].between(30.3, 31).all() and table["lon"].between(76.4, 77).all()
    table.to_csv(DATA / "mohali" / "blackspots.csv", index=False)
    print(len(table), "places,", table["crashes"].sum(), "accidents,", table["deaths"].sum(), "deaths")


if __name__ == "__main__":
    main()
