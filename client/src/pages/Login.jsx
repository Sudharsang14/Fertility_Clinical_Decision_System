import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(username, password);
      navigate("/home");
    } catch (err) {
      setError(err?.response?.data?.error || "Invalid username or password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{
      minHeight: "100vh", width: "100%", display: "flex",
      alignItems: "center", justifyContent: "center",
      background: "radial-gradient(ellipse at 20% 50%, #d5e8da 0%, #e4ede6 45%, #eef3ee 100%)",
    }}>
      <div style={{
        width: 480, background: "#fff", borderRadius: 28, padding: "44px 48px 36px",
        boxShadow: "0 2px 4px rgba(28,43,32,.04), 0 8px 24px rgba(28,43,32,.08), 0 32px 80px rgba(28,43,32,.12)",
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 13, marginBottom: 30 }}>
          <div style={{
            width: 52, height: 52, background: "#4a7c59", borderRadius: 14,
            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, flexShrink: 0,
          }}>🏥</div>
          <div>
            <span style={{ fontFamily: "'DM Serif Display',serif", fontSize: 22, color: "#1c2b20", lineHeight: 1.1, display: "block" }}>
              FertilityCare
            </span>
            <span style={{ fontSize: 10.5, color: "#8fa898", textTransform: "uppercase", letterSpacing: ".09em", fontWeight: 500, display: "block" }}>
              Hospital System
            </span>
          </div>
        </div>

        <h2 style={{ fontFamily: "'DM Serif Display',serif", fontSize: 30, color: "#1c2b20", textAlign: "center", marginBottom: 6, fontWeight: 400 }}>
          Welcome back
        </h2>
        <p style={{ fontSize: 13, color: "#8fa898", textAlign: "center", marginBottom: 26 }}>
          Sign in to access the clinical dashboard
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field" style={{ marginBottom: 16 }}>
            <label>Username</label>
            <input value={username} onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username" autoFocus autoComplete="off" required />
          </div>
          <div className="field" style={{ marginBottom: 16 }}>
            <label>Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password" autoComplete="new-password" required />
          </div>
          <button type="submit" className="btn-primary full" disabled={busy} style={{ padding: 14, borderRadius: 12, fontSize: 15, marginTop: 4 }}>
            {busy ? "Signing in…" : "Sign In"}
          </button>
        </form>
        <div style={{ textAlign: "center", marginTop: 18, fontSize: 12, color: "#8fa898" }}>
          Account access is managed by your administrator.
        </div>
      </div>
    </div>
  );
}
