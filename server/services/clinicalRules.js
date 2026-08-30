/**
 * Direct JS port of the original rules/clinical_rules.py.
 * Kept separate from the ML service since it's simple deterministic logic
 * that doesn't need Python/pandas.
 */
export function ruleRecommendation(patient) {
  const { Age: age, AMH: amh, Diagnosis: diagnosis } = patient;

  if (diagnosis === "MaleFactor") return "ICSI recommended (male factor infertility)";
  if (diagnosis === "Tubal") return "IVF recommended (tubal blockage)";
  if (age >= 38 || amh < 1) return "IVF preferred (low ovarian reserve/advanced age)";
  if (diagnosis === "PCOS") return "Antagonist stimulation protocol";
  return "IUI or IVF based on clinician decision";
}
