import { useEffect, useState } from "react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function History() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [mineOnly, setMineOnly] = useState(true);
  const [loading, setLoading] = useState(true);

  const [error, setError] = useState(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/history", { params: { search, mine_only: mineOnly ? "1" : "0" } });
      setRows(res.data.rows);
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to load patient history.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []); // eslint-disable-line

  function handleSearchSubmit(e) {
    e.preventDefault();
    load();
  }

  async function downloadCsv() {
    try {
      const res = await api.get("/history/csv", { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = "patient_records.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError("Failed to export CSV.");
    }
  }

  return (
    <>
      <div className="page-header">
        <h1>Patient History</h1>
        <p>Previously analyzed patients and recorded treatment decisions.</p>
      </div>

      <div className="card">
        <form onSubmit={handleSearchSubmit} style={{ display: "flex", gap: 10, alignItems: "flex-end", marginBottom: 16 }}>
          <div className="field" style={{ flex: 1, marginBottom: 0 }}>
            <label>Search by patient name</label>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="e.g. Priya" />
          </div>
          {user?.role === "admin" && (
            <div className="toggle-row" style={{ marginBottom: 0 }}>
              <label className="toggle-sw">
                <input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} />
                <span className="slider" />
              </label>
              <span className="toggle-label">My records only</span>
            </div>
          )}
          <button type="submit" className="btn-secondary">Search</button>
          <button type="button" className="btn-secondary" onClick={downloadCsv}>Export CSV</button>
        </form>

        {loading ? (
          <p>Loading…</p>
        ) : error ? (
          <div className="alert alert-error">{error}</div>
        ) : rows.length === 0 ? (
          <p style={{ color: "var(--soft)" }}>No records found.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Patient</th><th>Age</th><th>Diagnosis</th><th>Predicted Success</th>
                  <th>ML Treatment</th><th>Final Treatment</th><th>Doctor</th><th>Date</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.patient_name}</td>
                    <td>{r.age}</td>
                    <td>{r.diagnosis}</td>
                    <td>{r.predicted_success}%</td>
                    <td>{r.ml_treatment}</td>
                    <td>
                      {r.final_treatment}
                      {r.final_treatment !== r.ml_treatment && (
                        <span className="badge badge-amber" style={{ marginLeft: 6 }}>Override</span>
                      )}
                    </td>
                    <td>{r.doctor_username}</td>
                    <td>{new Date(r.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
