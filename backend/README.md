# MedPair SafeCheck backend
    python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    python -m pytest -q
    uvicorn app.main:app --reload      # API docs: http://localhost:8000/docs
SQLite is the default. Set DATABASE_URL for PostgreSQL.
At startup, starter and catalog records are added or refreshed without dropping existing tables or data.
The catalog includes 1,504 Indian medicine brands from [MedicineNutri](https://medicinenutri.com/data/), licensed CC BY 4.0. Credit: Medicine compositions from medicinenutri.com (Satya Babu), CC BY 4.0.
It also includes 20,265 U.S. clinical and branded drug concepts (SCD/SBD) from the NLM RxNorm Current Prescribable Content release of December 7, 2026. The bundled snapshot was derived from the pinned [datasets/rxnorm](https://github.com/datasets/rxnorm/tree/2ebf6dfe0c70caebd674adf076bd87c318cfb81d) mirror of NLM's public-domain subset. Credit: U.S. National Library of Medicine, RxNorm Current Prescribable Content; NLM does not endorse this application.
RxNorm is U.S.-focused, not a complete global or veterinary catalog. Catalog membership identifies names and ingredients only; it does not establish regulatory approval, interaction safety, or suitability for a patient. Unclear compositions and all unreviewed safety data remain unknown. Do not use this prototype for real patient decisions.
