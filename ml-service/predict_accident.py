
import joblib
import pandas as pd

# Load trained model
saved_data = joblib.load("accident_model.pkl")

model = saved_data["model"]
feature_columns = saved_data["feature_columns"]

# New traffic conditions
new_data = pd.DataFrame([{
    "vehicle_count": 1800,
    "average_speed": 25,
    "weather": "Rainy",
    "light_condition": "Night",
    "road_type": "Highway",
    "number_of_lanes": 4
}])

# Convert categorical values using the same feature columns
new_data = pd.get_dummies(
    new_data,
    columns=["weather", "light_condition", "road_type"],
    dtype=int
)

# Ensure feature columns match training data
new_data = new_data.reindex(
    columns=feature_columns,
    fill_value=0
)

# Predict accident probability
prediction = model.predict(new_data)[0]
probability = model.predict_proba(new_data)[0][1]

print("ACCIDENT PREDICTION")
print("-------------------")
print("Prediction:", "Accident Risk" if prediction == 1 else "No Accident Risk")
print("Estimated Model Probability:", round(probability * 100, 2), "%")
