import pandas as pd
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.impute import SimpleImputer
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import precision_recall_curve, average_precision_score

df = pd.read_csv("datasets/chattanooga_training.csv")
groups = df.groupby(["road", "mile"]).ngroup()
X = df.drop(columns=["road", "mile", "label"])
y = df["label"]

outer = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
train_idx, _ = next(outer.split(X, y, groups))

inner = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=17)
a, b = next(inner.split(X.iloc[train_idx], y.iloc[train_idx],
                        groups.iloc[train_idx]))
fit_idx, val_idx = train_idx[a], train_idx[b]

model = Pipeline([
    ("imputer", SimpleImputer(strategy="median")),
    ("classifier", RandomForestClassifier(
        n_estimators=200, class_weight="balanced",
        random_state=42, n_jobs=-1
    ))
])

print("Training...", flush=True)
model.fit(X.iloc[fit_idx], y.iloc[fit_idx])
scores = model.predict_proba(X.iloc[val_idx])[:, 1]
actual = y.iloc[val_idx]

print("Validation labels:", actual.value_counts().to_dict())
print("Average precision:", average_precision_score(actual, scores))

precision, recall, thresholds = precision_recall_curve(actual, scores)
for t in [0.05, 0.10, 0.20, 0.30, 0.50]:
    predicted = scores >= t
    tp = int(((actual.to_numpy() == 1) & predicted).sum())
    fp = int(((actual.to_numpy() == 0) & predicted).sum())
    positives = int((actual == 1).sum())
    print(f"Threshold {t:.2f}: "
          f"precision={tp / max(tp + fp, 1):.3f}, "
          f"recall={tp / max(positives, 1):.3f}, "
          f"false alarms={fp}")
    