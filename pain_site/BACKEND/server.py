from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR.parent / "frontend"

bundle = joblib.load(BASE_DIR / "outputs" / "pain_model.joblib")

app = FastAPI(title="Pain score API")

# The website is served by this same server (see the mount at the bottom), so
# CORS is only needed if you open the HTML files another way (Live Server, file://).
app.add_middleware(
    CORSMiddleware,
    allow_origins=["null"],  # pages opened directly from disk (file://)
    allow_origin_regex=r"^http://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_methods=["*"],
    allow_headers=["*"],
)


class Signals(BaseModel):
    # Wide physiological limits: they reject typos (e.g. 700 bpm), not unusual patients.
    frequence_cardiaque_bpm: float = Field(ge=20, le=250)
    ECG_HRV_RMSSD_ms: float = Field(ge=0, le=300)
    PPG_amplitude_au: float = Field(ge=0, le=5)
    conductance_cutanee_GSR_uS: float = Field(ge=0, le=50)
    temperature_cutanee_C: float = Field(ge=20, le=45)
    respiration_rpm: float = Field(ge=1, le=60)
    activite_musculaire_EMG_uV: float = Field(ge=0, le=500)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/predict")
def predict(s: Signals):
    X = pd.DataFrame([s.model_dump()])[bundle["features"]]
    pred = float(np.clip(bundle["model"].predict(X)[0], 0, 10))
    return {"pain_score": round(pred, 2), "rounded": int(round(pred))}


# Serve the website at http://127.0.0.1:8000/  (must stay after the API routes)
if FRONTEND_DIR.is_dir():
    app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
