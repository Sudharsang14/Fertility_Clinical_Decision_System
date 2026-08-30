import joblib
import pandas as pd
import shap
import numpy as np

# =====================================
# LOAD MODELS
# =====================================

import os as _os
_MODEL_DIR = _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "models")

success_model   = joblib.load(_os.path.join(_MODEL_DIR, "success_model.pkl"))
treatment_model = joblib.load(_os.path.join(_MODEL_DIR, "treatment_model.pkl"))
diag_encoder    = joblib.load(_os.path.join(_MODEL_DIR, "diagnosis_encoder.pkl"))
treat_encoder   = joblib.load(_os.path.join(_MODEL_DIR, "treatment_encoder.pkl"))

# =====================================
# FEATURE ORDER (MUST MATCH TRAINING)
# =====================================

FEATURE_ORDER = [
    "Age",
    "BMI",
    "AMH",
    "FSH",
    "LH",
    "Diagnosis",
    "PreviousFailures"
]

# =====================================
# PREPROCESS INPUT
# =====================================

def preprocess(patient):

    p = patient.copy()

    p["Diagnosis"] = diag_encoder.transform([p["Diagnosis"]])[0]

    df = pd.DataFrame([p])

    return df[FEATURE_ORDER]

# =====================================
# SAFE SHAP VALUES
# =====================================

def safe_shap_values(model, df):

    explainer = shap.TreeExplainer(model)
    shap_values = explainer.shap_values(df)

    if isinstance(shap_values, list):
        shap_vals = shap_values[-1][0]
    else:
        shap_vals = shap_values[0]

    values = []

    for v in shap_vals:
        if isinstance(v, (list, np.ndarray)):
            values.append(float(v[0]))
        else:
            values.append(float(v))

    return values

# =====================================
# MAIN PREDICTION FUNCTION
# =====================================

def predict(patient):

    df = preprocess(patient)

    # -----------------------------
    # SUCCESS PROBABILITY
    # -----------------------------

    prob = float(success_model.predict_proba(df)[0][1]) * 100

    # -----------------------------
    # TREATMENT PREDICTION
    # -----------------------------

    treat_pred = treatment_model.predict(df)[0]

    treatment = treat_encoder.inverse_transform([treat_pred])[0]

    # -----------------------------
    # SHAP EXPLANATION
    # -----------------------------

    shap_vals = safe_shap_values(success_model, df)

    explanation = {
        FEATURE_ORDER[i]: shap_vals[i]
        for i in range(len(FEATURE_ORDER))
    }

    return round(prob, 2), treatment, explanation


# =====================================
# CLINICAL TEXT EXPLANATION
# =====================================
def clinical_text_explanation(patient):
    """Generate clinical interpretation messages from raw patient values."""
    msgs = []

    amh   = patient.get("AMH", 0)
    age   = patient.get("Age", 0)
    bmi   = patient.get("BMI", 0)
    fsh   = patient.get("FSH", 0)
    lh    = patient.get("LH", 0)
    fails = patient.get("PreviousFailures", 0)
    diag  = str(patient.get("Diagnosis", "")).lower()

    msgs.append(
        "Good ovarian reserve improves success" if amh >= 1 else
        "Low ovarian reserve may reduce success"
    )
    msgs.append(
        "Younger age favors better outcome" if age < 35 else
        "Advanced age lowers implantation probability"
    )
    msgs.append(
        "Healthy BMI supports treatment success" if 18.5 <= bmi <= 24.9 else
        "High or low BMI negatively affects fertility outcome"
    )
    msgs.append(
        "Balanced FSH supports ovarian response" if fsh < 10 else
        "High FSH indicates reduced ovarian reserve"
    )
    msgs.append(
        "Balanced LH improves ovulation quality" if 5 <= lh <= 20 else
        "Hormonal imbalance may affect ovulation"
    )
    msgs.append(
        "Fewer past failures improve prognosis" if fails == 0 else
        "Multiple failures slightly reduce success"
    )
    if diag == "pcos":
        msgs.append("PCOS may require specialized treatment")
    elif diag == "endometriosis":
        msgs.append("Endometriosis can affect implantation")
    else:
        msgs.append("Diagnosis type influences prognosis")

    return msgs