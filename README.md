<div align="center">

# MedPair SafeCheck

### A prototype for exploring medication combinations, interaction flags, and timing guidance.

<p>
  <img alt="Python 3.10+" src="https://img.shields.io/badge/Python-3.10%2B-3776AB?style=for-the-badge&logo=python&logoColor=white">
  <img alt="FastAPI" src="https://img.shields.io/badge/API-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/UI-React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB">
  <img alt="Vite" src="https://img.shields.io/badge/Build-Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white">
</p>

</div>

> [!WARNING]
> **Not for medical use.** This project is a software prototype, not medical advice or a diagnosis. Its starter dataset is unreviewed and may be incomplete or incorrect; doses are not checked. Never use its results to start, stop, or change treatment. Ask a licensed pharmacist or clinician about medication decisions.

---

## What you can explore

| Capability | Description |
| --- | --- |
| **Combination checks** | Compare a primary medicine with one or more co-medications. |
| **Interaction signals** | Review starter-dataset severity, duplicate ingredients, and same-class flags. |
| **Timing and food notes** | See spacing windows and food guidance when the dataset provides them. |
| **Patient context** | View dataset flags for age group, pregnancy, breastfeeding, kidney, and liver cautions. |
| **Uncertain matches** | Unrecognized or externally resolved names are not treated as confirmed safe. |

The rule engine is deterministic. RxNorm is used only for optional US medicine-name lookup; it does not supply interaction or safety rules.

## How it fits together

```mermaid
flowchart LR
    U[You] --> W[React + Vite]
    W -->|/api| A[FastAPI]
    A --> R[Deterministic rule engine]
    R --> D[(SQLite starter data)]
    R -. optional name lookup .-> X[RxNorm]
    F[openFDA ingestion] --> Q[Human review queue]
```

## Quick start

You will need **Python 3.10+**, **Node.js**, and **npm**. Run the backend and frontend in separate terminals from the project root.

### 1. Start the backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

For macOS/Linux, activate the environment with `source .venv/bin/activate`.

### 2. Start the frontend

In another terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Open the local address printed by Vite (usually `http://localhost:5173`). The development server forwards `/api` requests to the backend at `http://127.0.0.1:8000`.

### 3. Explore the API

With the backend running, open **[API documentation](http://127.0.0.1:8000/docs)**.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Service and dataset status |
| `GET` | `/api/drugs/search?q=...` | Search medicine names |
| `GET` | `/api/drugs/{drug_id}` | Get catalog details |
| `POST` | `/api/check` | Check a medicine combination |

Example `POST /api/check` body:

```json
{
  "primary": "Thyronorm",
  "co_medications": ["Tums"],
  "patient": {
    "age_group": "adult",
    "pregnancy": "none",
    "breastfeeding": false,
    "kidney_caution": false,
    "liver_caution": false
  }
}
```

## Development

Run backend tests from `backend/`:

```powershell
python -m pytest -q
```

Build the frontend from `frontend/`:

```powershell
npm run build
```

## Data notes

- The starter catalog and rules live in [`backend/app/seed.py`](backend/app/seed.py).
- The app uses SQLite by default and **drops and reseeds its tables at every startup**. Do not connect it to a database with data you need to keep.
- PostgreSQL can be selected with `DATABASE_URL`, for example: `postgresql+psycopg://user:password@localhost/medpair`.
- RxNorm lookups require internet access. Offline or unresolved names remain unrecognized.

<details>
<summary><strong>Optional: fetch label text for human review</strong></summary>

From `backend/`, run:

```powershell
python ingest_openfda.py levothyroxine paracetamol
```

The script appends source label sections to a review queue; it does not update the rule tables. `OPENFDA_API_KEY` is optional. A qualified reviewer must verify any proposed rule before it is added to the starter dataset.

</details>

---

<div align="center">
<sub>Built as a prototype. Treat unknown as unknown, and involve a qualified healthcare professional in medication decisions.</sub>
</div>
