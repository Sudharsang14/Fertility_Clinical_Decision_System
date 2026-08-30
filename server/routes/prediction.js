import { Router } from "express";
import axios from "axios";
import { pool } from "../config/db.js";
import { requireAuth } from "../middleware/auth.js";
import { ruleRecommendation } from "../services/clinicalRules.js";
import { generateClinicalPdf } from "../services/pdfGenerator.js";

const router = Router();
const ML_URL = process.env.ML_SERVICE_URL || "http://localhost:8000";

const ML_WEIGHT = 0.5;
const SIM_WEIGHT = 0.5;

export const TREATMENT_OPTIONS = [
  "IVF", "ICSI", "IUI", "Frozen Embryo Transfer",
  "Ovulation Induction", "Donor Egg IVF", "Donor Sperm IUI", "Embryo Donation",
];

router.get("/treatment-options", requireAuth, (req, res) => {
  res.json({ options: TREATMENT_OPTIONS });
});

/**
 * POST /api/prediction/analyze
 * Orchestrates: ML service (/predict, /similar-patients) + rules engine +
 * hybrid scoring — exactly the logic that used to live inline in app.py.
 */
router.post("/analyze", requireAuth, async (req, res) => {
  try {
    const { patient_name, age, bmi, amh, fsh, lh, previous_failures, diagnosis } = req.body;
    if (!patient_name) return res.status(400).json({ error: "Please enter patient name." });

    const rawFields = { Age: age, BMI: bmi, AMH: amh, FSH: fsh, LH: lh, PreviousFailures: previous_failures };
    const missingOrInvalid = Object.entries(rawFields).find(
      ([, v]) => v === "" || v === null || v === undefined || Number.isNaN(Number(v))
    );
    if (missingOrInvalid || !diagnosis) {
      return res.status(400).json({ error: "Please fill in all fields with valid values." });
    }

    const patient = {
      Age: Number(age), BMI: Number(bmi), AMH: Number(amh),
      FSH: Number(fsh), LH: Number(lh), Diagnosis: diagnosis,
      PreviousFailures: Number(previous_failures),
    };

    const [predictRes, similarRes] = await Promise.all([
      axios.post(`${ML_URL}/predict`, patient),
      axios.post(`${ML_URL}/similar-patients`, patient),
    ]);

    const { prob, ml_treatment: mlTreatment, explanation, messages } = predictRes.data;
    const { similar, stats } = similarRes.data;
    const rule = ruleRecommendation(patient);

    if (!stats.length) {
      return res.status(422).json({ error: "No treatment statistics found for similar patients." });
    }

    const scoredStats = stats
      .map((s) => ({
        ...s,
        HybridScore: s["SuccessRate(%)"] * SIM_WEIGHT + (s.Treatment === mlTreatment ? prob * ML_WEIGHT : 0),
      }))
      .sort((a, b) => b.HybridScore - a.HybridScore);

    const best = scoredStats[0];
    const expRows = Object.entries(explanation).map(([Feature, Impact]) => ({ Feature, Impact }));

    const result = {
      patient_name, age: patient.Age, bmi: patient.BMI, amh: patient.AMH,
      fsh: patient.FSH, lh: patient.LH, diagnosis: patient.Diagnosis,
      previous_failures: patient.PreviousFailures,
      prob, ml_treatment: mlTreatment, rule, messages,
      exp_rows: expRows, similar_rows: similar, stats_rows: scoredStats,
      best_treatment: best.Treatment, best_rate: best["SuccessRate(%)"],
      hybrid_score: Math.round(best.HybridScore * 100) / 100,
      treatment_options: TREATMENT_OPTIONS,
    };

    res.json(result);
  } catch (err) {
    console.error(err?.response?.data || err.message);
    res.status(500).json({ error: "Analysis error: " + (err?.response?.data?.detail || err.message) });
  }
});

router.post("/save-decision", requireAuth, async (req, res) => {
  const d = req.body;
  try {
    const [result] = await pool.query(
      `INSERT INTO patient_history
        (patient_name, age, bmi, amh, fsh, lh, diagnosis, previous_failures,
         predicted_success, ml_treatment, final_treatment, override_reason, doctor_username)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        d.patient_name, d.age, d.bmi, d.amh, d.fsh, d.lh, d.diagnosis, d.previous_failures,
        d.prob, d.ml_treatment, d.final_treatment, d.override_reason || "", req.user.username,
      ]
    );
    res.json({ ok: true, msg: "Decision saved to database.", patient_id: result.insertId });
  } catch (err) {
    res.status(500).json({ ok: false, msg: err.message });
  }
});

router.post("/generate-pdf", requireAuth, async (req, res) => {
  try {
    const { result, override, override_treatment, override_reason } = req.body;
    if (!result) return res.status(400).json({ error: "No result provided. Please run analysis first." });

    const pdata = {
      PatientName: result.patient_name, Age: result.age, BMI: result.bmi,
      AMH: result.amh, FSH: result.fsh, LH: result.lh,
      Diagnosis: result.diagnosis, PreviousFailures: result.previous_failures,
    };
    const best = result.stats_rows[0];

    const pdfBuffer = await generateClinicalPdf({
      pdata,
      prob: result.prob,
      mlTreatment: result.ml_treatment,
      expRows: result.exp_rows,
      stats: result.stats_rows,
      best,
      override: !!override,
      overrideTreatment: override_treatment,
      overrideReason: override_reason,
      doctorName: req.user.full_name || req.user.username,
      patientId: result.patient_id,
    });

    const safeName = result.patient_name.replace(/[^\w-]/g, "_");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${safeName}_report.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
