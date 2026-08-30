# FertilityCare — Clinical Decision Support System (Full-Stack Edition)

A re-architected version of the original Flask/Jinja2 monolith, rebuilt as a
**React + Node/Express + Python (FastAPI) microservice** stack, backed by
MySQL. Same clinical logic and ML models — different, more scalable
architecture.

## Why this architecture

| Concern | Technology | Why |
|---|---|---|
| UI | React (Vite) + React Router + Recharts | Component-driven UI, client-side charts instead of server-rendered matplotlib images |
| API / orchestration | Node.js + Express | Auth, sessions (JWT), MySQL access, PDF generation, orchestrates the ML service |
| ML inference | Python + FastAPI | Keeps the existing scikit-learn RandomForest models + SHAP explainability — these don't port to JS/ONNX without losing explainability |
| Database | MySQL | Unchanged schema (`users`, `patient_history`) |

The ML models, encoders (`.pkl` files), similarity engine, and clinical
rules logic are carried over from the original app **unchanged** — only the
transport layer (Flask route → FastAPI route, called over HTTP by Express)
changed.

## Project structure

```
fertility-fullstack/
├── client/                # React (Vite) frontend
│   └── src/
│       ├── pages/         # Login, Home, Prediction, History, Admin, Settings
│       ├── components/    # Layout (sidebar), ProtectedRoute
│       ├── context/       # AuthContext
│       ├── api/           # axios client
│       └── theme.css      # Ported design tokens (sage-green clinical theme)
├── server/                # Express API
│   ├── routes/            # auth, prediction, history, admin, settings
│   ├── services/          # clinicalRules.js, pdfGenerator.js (pdfkit)
│   ├── middleware/         # auth (JWT), asyncHandler
│   └── config/db.js       # MySQL pool + schema init
├── python-ml-service/     # FastAPI ML microservice
│   ├── main.py            # /predict, /similar-patients endpoints
│   ├── predictor.py        # unchanged from original (RandomForest + SHAP)
│   ├── similarity_engine.py # unchanged (KNN similarity)
│   ├── models/             # trained .pkl models (copied from original app)
│   └── data/                # training/reference dataset
```

## Running the project

You'll need Node 20+, Python 3.11+, and a local MySQL/MariaDB server.

**1. ML service**
```bash
cd python-ml-service
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

**2. Express API**
```bash
cd server
npm install
npm run dev
```
A `.env` is already included with your MySQL credentials and a generated
JWT secret — edit it if your DB password/host differ. (`.env.example` is
also there as a template if you ever need to regenerate it.)
On first run it creates the `cdss` database/tables (if missing) and seeds a
default admin account: **admin / admin123** — change this immediately via
Settings.

**3. React client**
```bash
cd client
npm install
npm run dev
```
Open http://localhost:5173.

## What changed vs. the original Flask app

- **Auth**: SHA-256+salt session auth → JWT in an httpOnly cookie, passwords hashed with bcrypt.
- **Charts**: server-rendered matplotlib PNGs → live client-side Recharts (interactive, no image regeneration needed to re-theme).
- **PDF report**: ReportLab → pdfkit, same 4-page layout (patient info, feature impact, treatment ranking, AI recommendation + doctor override signature block).
- **Session state**: Flask server-side session → the analysis result is returned directly to the client and passed back on save/PDF requests (stateless API).
- **Everything else** (ML models, similarity engine, clinical rules, hybrid scoring formula, DB schema) is functionally identical.

## Known follow-ups worth doing before production

- Rotate the default admin password and `JWT_SECRET` immediately.
- Add rate limiting to `/api/auth/login`.
- Add input validation (e.g. `zod`/`joi`) on the Express routes — currently minimal.
- Add automated tests (the manual end-to-end flow — login → analyze → save → PDF — has been verified working, but there's no test suite yet).
