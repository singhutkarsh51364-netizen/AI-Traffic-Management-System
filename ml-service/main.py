
from fastapi import FastAPI
from pydantic import BaseModel
import pandas as pd
import joblib

app = FastAPI(
    title="AI Traffic Management ML Service",
    description="Machine Learning service for accident risk and traffic congestion prediction",
    version="1.0.0"
)

# Load the trained model
saved_data = joblib.load("accident_model.pkl")
model = saved_data["model"]
feature_columns = saved_data["feature_columns"]


# Input data format
class AccidentInput(BaseModel):
    vehicle_count: int
    average_speed: float
    weather: str
    light_condition: str
    road_type: str
    number_of_lanes: int


@app.get("/")
def home():
    return {
        "message": "AI Traffic Management ML Service is running!",
        "status": "success"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "Machine Learning Service"
    }


@app.post("/predict-accident")
def predict_accident(data: AccidentInput):

    new_data = pd.DataFrame([data.model_dump()])

    new_data = pd.get_dummies(
        new_data,
        columns=["weather", "light_condition", "road_type"],
        dtype=int
    )

    new_data = new_data.reindex(
        columns=feature_columns,
        fill_value=0
    )

    prediction = model.predict(new_data)[0]
    probability = model.predict_proba(new_data)[0][1]

    return {
        "prediction": "Accident Risk" if prediction == 1 else "No Accident Risk",
        "model_probability": round(float(probability) * 100, 2),
        "model_version": "v1.0"
    }
