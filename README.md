# MedPair SafeCheck

MedPair SafeCheck is a prototype web application for exploring potential medication interactions and administration timing. It combines a React interface with a FastAPI backend and a deterministic rule engine.

> **Important:** This project is for demonstration and evaluation only. Its medication dataset is unreviewed and may be incomplete or incorrect. It is not medical advice, does not check doses, and must not be used to make treatment decisions. Confirm medication questions with a licensed pharmacist or clinician. Seek emergency help for an emergency.

## What it does

- Accepts a primary medicine, one or more co-medications, and optional patient context.
- Suggests matches from the local starter catalog. Name lookup can use RxNorm for US medicine names; externally resolved names are explicitly treated as unknown until reviewed.
- Reports possible duplicate ingredients, same-class combinations, interaction severity, food guidance, and patient-context flags.
- Shows timing windows when the starter rules include spacing guidance.
- Returns unknown when a medicine or combination cannot be confirmed by the starter dataset.
- Provides a review queue workflow for fetching FDA label sections. Fetched label text is for human review and does not update the safety rules.

The rule engine is deterministic; external name lookup is used for identification only, not for safety decisions.

## Project layout

```text
backend/
  app/                 FastAPI application, rule engine, and starter dataset
  tests/               Backend API and rule tests
  ingest_openfda.py    Fetch label sections into a pharmacist review queue
frontend/
  src/                 React application
```

## Requirements

- Python 3.10 or later
- Node.js and npm
- Internet access for optional RxNorm name lookup and FDA label ingestion

## Run locally

Start the backend from a terminal:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

On macOS or Linux, activate the virtual environment with `source .venv/bin/activate`.

In a second terminal, start the frontend:

```powershell
cd frontend
npm ci
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`). The Vite development server proxies `/api` requests to `http://127.0.0.1:8000`.

The backend uses SQLite by default. It drops and reseeds its tables at every startup, so do not point it at a database containing data you need to preserve. To use PostgreSQL instead, set `DATABASE_URL` before starting the backend, for example:

```powershell
$env:DATABASE_URL = "postgresql+psycopg://user:password@localhost/medpair"
```

## API

Interactive API documentation is available at `http://127.0.0.1:8000/docs` while the backend is running.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health and dataset status |
| `GET` | `/api/drugs/search?q=...` | Search for medicine names |
| `GET` | `/api/drugs/{drug_id}` | Get a catalog medicine and its ingredient details |
| `POST` | `/api/check` | Check a medicine combination against the starter dataset |

Example request:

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

## Development checks

Run backend tests from the `backend` directory:

```powershell
python -m pytest -q
```

Build the frontend from the `frontend` directory:

```powershell
npm run build
```

## Data and review workflow

The initial catalog and interaction rules are defined in `backend/app/seed.py`. The dataset is explicitly unreviewed. Review files such as `review_queue.jsonl` and `review_for_pharmacist.txt` are inputs to a human review process; they are not validated clinical guidance.

To fetch label sections for human review, run from the `backend` directory:

```powershell
python ingest_openfda.py levothyroxine paracetamol
```

An optional `OPENFDA_API_KEY` environment variable can be used to authenticate requests to the openFDA API. The ingestion script only appends source label text to the review queue; a qualified reviewer must verify any proposed changes before they are added to the starter dataset.
