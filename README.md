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
> **Not for medical use.** This project is a software prototype, not medical advice or a diagnosis. Its interaction and patient-safety rules are unreviewed and may be incomplete or incorrect; doses are not checked. Catalog compositions are for medicine identification and must be verified against the package. Never use results to start, stop, or change treatment. Ask a licensed pharmacist or clinician about medication decisions.

---

## What you can explore

| Capability | Description |
| --- | --- |
| **Combination checks** | Compare a primary medicine with one or more co-medications. |
| **Interaction signals** | Review starter-dataset severity, duplicate ingredients, and same-class flags. |
| **Timing and food notes** | See spacing windows and food guidance when the dataset provides them. |
| **Patient context** | View dataset flags for age, pregnancy, breastfeeding, kidney, and liver cautions. |
| **Uncertain matches** | Unrecognized or externally resolved names are not treated as confirmed safe. |

The rule engine is deterministic. Medicine suggestions search the bundled local catalog, including a U.S. RxNorm snapshot, for responsiveness; an unresolved name may use the RxNorm API as an optional name-lookup fallback when a combination is checked. Neither source provides interaction or patient-safety rules.

## How it fits together

```mermaid
flowchart LR
    U[You] --> W[React + Vite]
    W -->|/api| A[FastAPI]
    A --> R[Deterministic rule engine]
    R --> D[(SQLite catalog and rules)]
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
For a Vercel deployment with `frontend/` as its project root, [`frontend/vercel.json`](frontend/vercel.json) forwards `/api/*` requests to the Render backend. The backend root URL is not a web page; use `/api/health` to check its status.

### 3. Explore the API

With the backend running, open **[API documentation](http://127.0.0.1:8000/docs)**.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Service and dataset status |
| `GET` | `/api/drugs/search?q=...` | Search medicine names |
| `GET` | `/api/drugs/{drug_id}` | Get catalog details |
| `POST` | `/api/check` | Check a medicine combination |

The check accepts an age from 1 to 100 years. Available age flags use broad ranges: age 1, ages 2–12, ages 13–64, and ages 65–100. These flags are not age-specific dosing guidance.

Example `POST /api/check` body:

```json
{
  "primary": "Thyronorm",
  "co_medications": ["Tums"],
  "patient": {
    "age": 30,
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

- The starter safety rules live in [`backend/app/seed.py`](backend/app/seed.py). They are not clinically validated.
- The medicine-name catalog includes 1,504 Indian brands from [MedicineNutri's brand-composition dataset](https://medicinenutri.com/data/), licensed CC BY 4.0. The CSV is included at [`backend/medicinenutri-brand-compositions.csv`](backend/medicinenutri-brand-compositions.csv); credit: Medicine compositions from [medicinenutri.com](https://medicinenutri.com/) (Satya Babu), CC BY 4.0.
- The catalog also includes 20,265 U.S. clinical and branded drug concepts (SCD/SBD) from the NLM RxNorm Current Prescribable Content release of December 7, 2026. Its bundled snapshot is derived from the pinned [datasets/rxnorm](https://github.com/datasets/rxnorm/tree/2ebf6dfe0c70caebd674adf076bd87c318cfb81d) mirror of NLM's public-domain subset. Credit: U.S. National Library of Medicine, RxNorm Current Prescribable Content; NLM does not endorse this application. This is not a complete global or veterinary catalog.
- Searchable products with ambiguous compositions are included but marked with an unverified composition. Newly imported ingredients have unknown safety flags; the catalog does not provide or imply interaction safety.
- The app uses SQLite by default and seeds missing records at startup without dropping existing tables or data.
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
