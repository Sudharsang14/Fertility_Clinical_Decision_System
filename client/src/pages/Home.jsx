import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const INFO_CARDS = [
  { icon: "🧬", title: "ML Success Prediction", text: "Random Forest models estimate treatment success probability from clinical markers (AMH, FSH, LH, BMI, age)." },
  { icon: "🔎", title: "Similarity Engine", text: "K-nearest-neighbour matching surfaces how similar past patients responded to each treatment." },
  { icon: "📋", title: "Clinical Rules", text: "A deterministic rules layer cross-checks the ML output against established clinical heuristics." },
  { icon: "📄", title: "Explainable Reports", text: "SHAP feature-impact charts and downloadable PDF reports support transparent clinical decisions." },
];

const STEPS = [
  "Enter the patient's clinical parameters in the Prediction tab.",
  "Review the ML-suggested treatment, hybrid score, and feature impact.",
  "Compare against similar-patient treatment success rates.",
  "Confirm or override the recommendation, then save and export a PDF report.",
];

export default function Home() {
  const { user } = useAuth();
  return (
    <>
      <div className="card animate-in" style={{
        background: "linear-gradient(135deg,#1c2b20 0%,#2e4d38 100%)",
        color: "#fff", border: "none",
      }}>
        <h1 style={{ fontSize: 26, marginBottom: 8 }}>
          Welcome back, {user?.full_name || user?.username}
        </h1>
        <p style={{ fontSize: 14, opacity: 0.82, lineHeight: 1.7, maxWidth: 620 }}>
          Run a new fertility treatment prediction, blending machine-learning
          models, similar-patient outcomes, and clinical rules into a single
          hybrid recommendation.
        </p>
        <Link to="/prediction" className="btn-primary" style={{ marginTop: 20, background: "#52b06e" }}>
          Start New Prediction
        </Link>
      </div>

      <div className="two-col">
        {INFO_CARDS.map((c) => (
          <div className="card" key={c.title}>
            <div style={{ fontSize: 26, marginBottom: 10 }}>{c.icon}</div>
            <h3 style={{ fontSize: 14, marginBottom: 8 }}>{c.title}</h3>
            <p style={{ fontSize: 13, color: "var(--mid)", lineHeight: 1.7 }}>{c.text}</p>
          </div>
        ))}
      </div>

      <div className="card">
        <h3 className="card-title">How it works</h3>
        {STEPS.map((s, i) => (
          <div key={i} style={{ display: "flex", gap: 14, padding: "12px 0", borderBottom: i < STEPS.length - 1 ? "1px solid #f2f5f3" : "none" }}>
            <div style={{
              minWidth: 28, height: 28, background: "var(--charcoal)", color: "#fff",
              borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 12, fontWeight: 600,
            }}>{i + 1}</div>
            <p style={{ fontSize: 13.5, color: "var(--mid)", paddingTop: 4 }}>{s}</p>
          </div>
        ))}
      </div>
    </>
  );
}
