import { useEffect, useRef, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell, ResponsiveContainer, ReferenceLine,
} from "recharts";
import api from "../api/client";

const DIAGNOSES = ["Normal", "PCOS", "Endometriosis", "MaleFactor", "Tubal"];

const initialForm = {
  patient_name: "", age: 30, bmi: 24.0, amh: 2.5, fsh: 7.0, lh: 6.0,
  previous_failures: 0, diagnosis: "Normal",
};

export default function Prediction() {
  const [form, setForm] = useState(initialForm);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [override, setOverride] = useState(false);
  const [overrideTreatment, setOverrideTreatment] = useState("");
  const [overrideReason, setOverrideReason] = useState("");
  const [saveMsg, setSaveMsg] = useState(null);
  const [interpShown, setInterpShown] = useState(0);
  const alreadySaved = useRef(false);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleAnalyze(e) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setSaveMsg(null);
    setInterpShown(0);
    alreadySaved.current = false;
    setBusy(true);
    try {
      const res = await api.post("/prediction/analyze", form);
      setResult(res.data);
    } catch (err) {
      setError(err?.response?.data?.error || "Analysis error.");
    } finally {
      setBusy(false);
    }
  }

  // Stagger-reveal the clinical interpretation bullets, like the original app.
  useEffect(() => {
    if (!result) return;
    const total = result.messages.length;
    let i = 0;
    const timers = [];
    while (i < total) {
      const idx = i;
      timers.push(setTimeout(() => setInterpShown((n) => Math.max(n, idx + 1)), 400 + idx * 100));
      i++;
    }
    return () => timers.forEach(clearTimeout);
  }, [result]);

  async function handleSaveDecision() {
    if (!result) return;
    if (alreadySaved.current) {
      setSaveMsg({ type: "info", text: "Decision already saved." });
      return;
    }
    const finalTreatment = override && overrideTreatment ? overrideTreatment : result.best_treatment;
    try {
      const res = await api.post("/prediction/save-decision", {
        patient_name: result.patient_name, age: result.age, bmi: result.bmi,
        amh: result.amh, fsh: result.fsh, lh: result.lh, diagnosis: result.diagnosis,
        previous_failures: result.previous_failures, prob: result.prob,
        ml_treatment: result.ml_treatment, final_treatment: finalTreatment,
        override_reason: override ? overrideReason : "",
      });
      setResult((r) => ({ ...r, patient_id: res.data.patient_id }));
      alreadySaved.current = true;
      setSaveMsg({ type: "success", text: res.data.msg });
    } catch (err) {
      setSaveMsg({ type: "error", text: err?.response?.data?.msg || "Failed to save decision." });
    }
  }

  async function handleDownloadPdf() {
    if (!result) return;
    setSaveMsg({ type: "info", text: "Generating PDF…" });
    try {
      const res = await api.post(
        "/prediction/generate-pdf",
        { result, override, override_treatment: overrideTreatment, override_reason: overrideReason },
        { responseType: "blob" }
      );
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${result.patient_name.replace(/[^\w-]/g, "_")}_report.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      setSaveMsg({ type: "success", text: "PDF downloaded successfully!" });
    } catch (err) {
      setSaveMsg({ type: "error", text: "Failed to generate PDF report." });
    }
  }

  const msgClass = { success: "alert-success", error: "alert-error", info: "alert-info" };

  return (
    <>
      <div className="page-header animate-in">
        <h1>🔬 Patient Fertility Prediction</h1>
        <p>Enter patient details to generate an AI-assisted treatment recommendation</p>
      </div>

      {error && <div className="alert alert-error animate-in">{error}</div>}

      {/* ── INPUT FORM ── */}
      <div className="card animate-in">
        {!busy ? (
          <>
            <div className="sec-title"><span className="sec-icon">📝</span> Patient Details</div>
            <form onSubmit={handleAnalyze}>
              <div className="field">
                <label>Patient Name *</label>
                <input placeholder="e.g. Jane Doe" value={form.patient_name}
                  onChange={(e) => update("patient_name", e.target.value)} required />
              </div>
              <div className="three-col">
                <div className="field"><label>Age</label>
                  <input type="number" min="18" max="50" value={form.age} onChange={(e) => update("age", e.target.value)} required /></div>
                <div className="field"><label>BMI</label>
                  <input type="number" step="0.1" value={form.bmi} onChange={(e) => update("bmi", e.target.value)} required /></div>
                <div className="field"><label>AMH</label>
                  <input type="number" step="0.1" value={form.amh} onChange={(e) => update("amh", e.target.value)} required /></div>
                <div className="field"><label>FSH</label>
                  <input type="number" step="0.1" value={form.fsh} onChange={(e) => update("fsh", e.target.value)} required /></div>
                <div className="field"><label>LH</label>
                  <input type="number" step="0.1" value={form.lh} onChange={(e) => update("lh", e.target.value)} required /></div>
                <div className="field"><label>Previous Failures</label>
                  <input type="number" min="0" max="10" value={form.previous_failures} onChange={(e) => update("previous_failures", e.target.value)} required /></div>
              </div>
              <div className="field" style={{ maxWidth: 260 }}>
                <label>Diagnosis</label>
                <select value={form.diagnosis} onChange={(e) => update("diagnosis", e.target.value)}>
                  {DIAGNOSES.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <button type="submit" className="btn-primary" style={{ width: "100%", justifyContent: "center" }}>
                🔬 Analyse Patient
              </button>
            </form>
          </>
        ) : (
          <div className="analysis-loader">
            <div className="spinner" />
            <div className="loader-text">Running AI analysis…</div>
          </div>
        )}
      </div>

      {result && (
        <div>
          {/* 1. Rule-based Recommendation */}
          <div className="result-section card">
            <div className="sec-title"><span className="sec-icon">📋</span> Rule-based Recommendation</div>
            <div className="rule-box" style={{ marginBottom: 0 }}>{result.rule}</div>
          </div>

          {/* 2. ML Success Prediction */}
          <div className="result-section card">
            <div className="sec-title"><span className="sec-icon">📈</span> ML Success Prediction</div>
            <div className="prob-block">
              <div className="prob-label">Predicted IVF Success Probability</div>
              <div className="prob-value">{result.prob}%</div>
              <div className="prob-tx">ML recommends: <strong>{result.ml_treatment}</strong></div>
            </div>
          </div>

          {/* 3. Feature Impact */}
          <div className="result-section card">
            <div className="sec-title"><span className="sec-icon">🔍</span> Feature Impact</div>
            <table className="feat-table">
              <thead>
                <tr><th style={{ width: 30 }}></th><th>Feature</th><th>Impact</th></tr>
              </thead>
              <tbody>
                {result.exp_rows.map((row, i) => (
                  <tr key={row.Feature}>
                    <td className="idx">{i}</td>
                    <td>{row.Feature}</td>
                    <td className={row.Impact >= 0 ? "feat-impact-pos" : "feat-impact-neg"}>
                      {row.Impact >= 0 ? "+" : ""}{row.Impact.toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 4. Impact Visualisation */}
          <div className="result-section card">
            <div className="sec-title"><span className="sec-icon">📊</span> Impact Visualisation</div>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={result.exp_rows} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="Feature" tick={{ fontSize: 12 }} width={90} />
                <Tooltip formatter={(v) => v.toFixed(4)} />
                <ReferenceLine x={0} stroke="#555" />
                <Bar dataKey="Impact">
                  {result.exp_rows.map((row, i) => (
                    <Cell key={i} fill={row.Impact < 0 ? "#c0392b" : "#4a7c59"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* 5. Clinical Interpretation */}
          <div className="result-section card">
            <div className="sec-title"><span className="sec-icon">🧠</span> Clinical Interpretation</div>
            <div>
              {result.messages.map((m, i) => (
                <div key={i} className={`interp-item ${i < interpShown ? "show" : ""}`}>
                  <span className="interp-bullet">•</span>{m}
                </div>
              ))}
            </div>
          </div>

          {/* 6. Similar Patients */}
          <div className="result-section card">
            <div className="sec-title"><span className="sec-icon">👥</span> Similar Patients</div>
            <div style={{ overflowX: "auto" }}>
              {result.similar_rows && result.similar_rows.length > 0 ? (
                <table className="sim-table">
                  <thead>
                    <tr>{Object.keys(result.similar_rows[0]).map((col) => <th key={col}>{col}</th>)}</tr>
                  </thead>
                  <tbody>
                    {result.similar_rows.map((row, i) => (
                      <tr key={i}>{Object.values(row).map((val, j) => <td key={j}>{String(val)}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="alert alert-info">No similar patients found in database.</div>
              )}
            </div>
          </div>

          {/* 7. Treatment Success Summary */}
          <div className="result-section card">
            <div className="sec-title"><span className="sec-icon">📊</span> Treatment Success Summary</div>
            <table className="tx-table">
              <thead>
                <tr><th>Treatment</th><th>Cases</th><th>Successes</th><th>SuccessRate(%)</th></tr>
              </thead>
              <tbody>
                {result.stats_rows.map((row) => (
                  <tr key={row.Treatment}>
                    <td>
                      <strong>{row.Treatment}</strong>
                      {row.Treatment === result.best_treatment && (
                        <span className="badge badge-sage" style={{ marginLeft: 5 }}>Best</span>
                      )}
                    </td>
                    <td>{row.Cases ?? "—"}</td>
                    <td>{row.Successes ?? "—"}</td>
                    <td><strong>{row["SuccessRate(%)"]}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 8. Treatment Success Ranking */}
          <div className="result-section card">
            <div className="sec-title"><span className="sec-icon">📈</span> Treatment Success Ranking</div>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={result.stats_rows} margin={{ bottom: 40 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="Treatment" angle={-20} textAnchor="end" interval={0} tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} unit="%" />
                <Tooltip />
                <Bar dataKey="SuccessRate(%)">
                  {result.stats_rows.map((row, i) => (
                    <Cell key={i} fill={row.Treatment === result.best_treatment ? "#1e6b35" : "#52b06e"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* 9. AI Recommended Treatment */}
          <div className="result-section card">
            <div className="sec-title"><span className="sec-icon">🏆</span> AI Recommended Treatment</div>
            <div className="ai-rec-box">
              <div className="ai-rec-head">
                <span style={{ fontSize: 20 }}>🏆</span>
                <span className="ai-rec-treatment">{result.best_treatment}</span>
              </div>
              <hr className="ai-rec-divider" />
              <div className="ai-rec-row">
                <div className="ai-rec-row-head"><span style={{ fontSize: 14 }}>🧠</span><span className="lbl">ML Prediction</span></div>
                <div className="ai-rec-row-body">
                  Probability: <strong>{result.prob}%</strong> &nbsp;|&nbsp; Suggested: <strong>{result.ml_treatment}</strong>
                </div>
              </div>
              <div className="ai-rec-row">
                <div className="ai-rec-row-head"><span style={{ fontSize: 14 }}>👥</span><span className="lbl">Similar Patient Analysis</span></div>
                <div className="ai-rec-row-body">
                  Best treatment: <strong>{result.best_treatment}</strong> — {result.best_rate}% success rate
                </div>
              </div>
              <div className="ai-rec-row">
                <div className="ai-rec-row-head"><span style={{ fontSize: 14 }}>⚙️</span><span className="lbl">Hybrid Score: {result.hybrid_score}</span></div>
              </div>
            </div>
          </div>

          {/* 10. Doctor Override + Actions */}
          <div className="result-section card">
            <div className="sec-title"><span className="sec-icon">👨‍⚕️</span> Doctor Override</div>
            <div className="override-box">
              <div className="override-title">🩺 Doctor wants to override AI recommendation</div>

              <div className="toggle-row" style={{ marginBottom: 12 }}>
                <label className="toggle-sw">
                  <input type="checkbox" checked={override} onChange={(e) => setOverride(e.target.checked)} />
                  <span className="slider" />
                </label>
                <span style={{ fontSize: 13, color: "var(--mid)" }}>Enable override</span>
              </div>

              {override && (
                <div style={{ marginBottom: 12 }}>
                  <div className="field" style={{ marginBottom: 10 }}>
                    <label>Alternative Treatment</label>
                    <select value={overrideTreatment} onChange={(e) => setOverrideTreatment(e.target.value)}>
                      <option value="">Select…</option>
                      {result.treatment_options.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label>Reason</label>
                    <textarea rows={2} placeholder="Clinical reasoning…" value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)} />
                  </div>
                </div>
              )}

              <div className="actions-row">
                <button className="action-btn-full action-btn-save" onClick={handleSaveDecision}>Save Decision</button>
                <button className="action-btn-full action-btn-pdf" onClick={handleDownloadPdf}>Generate PDF Report</button>
              </div>
              {saveMsg && (
                <div style={{ marginTop: 10 }}>
                  <div className={`alert ${msgClass[saveMsg.type]}`} style={{ marginBottom: 0 }}>{saveMsg.text}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
