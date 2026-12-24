# MedPair SafeCheck backend
    python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    python -m pytest -q
    uvicorn app.main:app --reload      # API docs: http://localhost:8000/docs
SQLite is the default. Set DATABASE_URL for PostgreSQL.
The app DROPS AND RESEEDS its tables on every start: use an empty database.
The dataset is unreviewed. Do not use it for real patient decisions.
