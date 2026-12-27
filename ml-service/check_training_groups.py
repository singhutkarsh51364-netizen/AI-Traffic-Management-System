import pandas as pd

df = pd.read_csv("datasets/chattanooga_training.csv")

print("Missing road values:", df["road"].isna().sum())
print("Missing mile values:", df["mile"].isna().sum())

groups = df.groupby(["road", "mile"])["label"].agg(
    ["count", "sum"]
)

print("Total road-mile groups:", len(groups))
print("Groups with accidents:", int((groups["sum"] > 0).sum()))
print("Groups with both labels:", int(
    ((groups["sum"] > 0) & (groups["sum"] < groups["count"])).sum()
))