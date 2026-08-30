"""
Fertility CDSS — ML Microservice
=================================
FastAPI wrapper around the existing scikit-learn models (RandomForest success/
treatment classifiers), the SHAP explainer, and the KNN similarity engine.

This service is intentionally "dumb" — it does one job (ML inference) and
exposes it over HTTP so the Node/Express API can call it. All model logic is
untouched from the original Flask app; only the transport layer changed.

Run:
    uvicorn main:app --reload --port 8000
"""
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import os

from predictor import predict, clinical_text_explanation
from similarity_engine import SimilarityEngine

app = FastAPI(title="Fertility CDSS — ML Service", version="1.0.0")

# Only the Express server should call this in production — lock down CORS
# via the ALLOWED_ORIGIN env var if you expose this beyond localhost.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_DATA_PATH = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "data", "fertility_clinical_dataset_1200.csv",
)
sim_engine = SimilarityEngine(_DATA_PATH)


class PatientIn(BaseModel):
    Age: int
    BMI: float
    AMH: float
    FSH: float
    LH: float
    Diagnosis: str
    PreviousFailures: int = Field(ge=0)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/predict")
def predict_route(patient: PatientIn):
    """Success probability + ML-suggested treatment + SHAP feature impact."""
    try:
        p = patient.model_dump()
        prob, ml_treatment, explanation = predict(p)
        messages = clinical_text_explanation(p)
        return {
            "prob": prob,
            "ml_treatment": ml_treatment,
            "explanation": explanation,
            "messages": messages,
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/similar-patients")
def similar_patients_route(patient: PatientIn):
    """K-nearest-neighbour similar patients + per-treatment success stats."""
    try:
        p = patient.model_dump()
        similar = sim_engine.find(p)
        stats = sim_engine.treatment_stats(p)
        return {
            "similar": similar.to_dict("records"),
            "stats": stats.to_dict("records"),
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
