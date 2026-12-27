import pandas as pd
from sklearn.model_selection import GroupShuffleSplit

df = pd.read_csv("datasets/chattanooga_training.csv")

groups = df.groupby(["road", "mile"]).ngroup()

splitter = GroupShuffleSplit(
    n_splits=1, test_size=0.2, random_state=42
)

train_idx, test_idx = next(
    splitter.split(df, df["label"], groups=groups)
)

train = df.iloc[train_idx]
test = df.iloc[test_idx]

print("Shared location groups:",
      len(set(groups.iloc[train_idx]) &
          set(groups.iloc[test_idx])))

for name, part in [("Train", train), ("Test", test)]:
    print(f"\n{name} rows:", len(part))
    print(part["label"].value_counts().sort_index())