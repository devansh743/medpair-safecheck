import csv
import json
import re
from pathlib import Path
from .rxnorm import SAME

CATALOG_PATH = Path(__file__).resolve().parent.parent / "medicinenutri-brand-compositions.csv"
REQUIRED_COLUMNS = {"brand", "composition"}
RXNORM_CATALOG_PATH = Path(__file__).resolve().parent.parent / "rxnorm-catalog.csv"
RXNORM_REQUIRED_COLUMNS = {"rxcui", "term_type", "name", "ingredients_json"}

_STRENGTH = re.compile(
    r"^(?P<name>.+?)\s+\d[\d,]*(?:\.\d+)?"
    r"(?:\s+(?:to|or)\s+\d[\d,]*(?:\.\d+)?)?\s*"
    r"(?:mcg|μg|µg|mg|gm|g|ml|iu|units?|au|cfu|%)"
    r"(?:\s*/\s*(?:\d[\d,]*(?:\.\d+)?\s*)?(?:mcg|μg|µg|mg|gm|g|ml|iu|units?|au|cfu))?"
    r"(?:\s+per\s+(?:\d[\d,]*(?:\.\d+)?\s*)?(?:ml|puff|spray|dose))?"
    r"(?:\s+\((?P<note>[^()]*)\))?$",
    re.IGNORECASE,
)
_SEVERAL_STRENGTHS = re.compile(
    r"^(?P<name>.+?)\s+several strengths(?:\s+\((?P<note>[^()]*)\))?$",
    re.IGNORECASE,
)
_AMBIGUOUS = re.compile(
    r"\b(?:blend|extracts?|formula|minerals?|multivitamins?|protein and nutrition|"
    r"several|vaccine)\b|[,()+]",
    re.IGNORECASE,
)
_ALIASES = {
    "acetaminophen": "paracetamol",
    "amoxycillin": "amoxicillin",
    "levothyroxine sodium": "levothyroxine",
}


def parse_composition(composition: str) -> list[str] | None:
    parts = [part.strip() for part in composition.split(";") if part.strip()]
    if not parts:
        return None

    ingredients = []
    for part in parts:
        match = _STRENGTH.fullmatch(part)
        if match:
            note = (match.group("note") or "").lower()
            if note and note not in {"adult", "several strengths", "slow release"}:
                return None
            name = match.group("name")
        elif several := _SEVERAL_STRENGTHS.fullmatch(part):
            note = (several.group("note") or "").lower()
            name = note if note in {"methylcobalamin", "mecobalamin"} else several.group("name")
        elif _AMBIGUOUS.search(part) or re.search(r"[\d%()]", part):
            return None
        else:
            name = part

        name = " ".join(name.lower().split()).strip(" .")
        if (
            not name
            or _AMBIGUOUS.search(name)
            or not re.fullmatch(r"[\w\s.'’/-]+", name)
        ):
            return None
        ingredients.append(_ALIASES.get(name, name))

    return list(dict.fromkeys(ingredients))


def catalog_products():
    with CATALOG_PATH.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source)
        missing = REQUIRED_COLUMNS - set(reader.fieldnames or ())
        if missing:
            raise ValueError(f"Medicine catalog is missing columns: {', '.join(sorted(missing))}")

        for line, row in enumerate(reader, start=2):
            brand = (row.get("brand") or "").strip()
            composition = (row.get("composition") or "").strip()
            if not brand or not composition:
                raise ValueError(f"Medicine catalog row {line} has no brand or composition")

            ingredients = parse_composition(composition)
            if not ingredients:
                ingredients = [f"unverified composition: {brand.lower()}"]

            yield brand.lower().replace(" ", "-"), brand, ingredients


def rxnorm_catalog_products():
    with RXNORM_CATALOG_PATH.open(encoding="utf-8", newline="") as source:
        reader = csv.DictReader(source)
        missing = RXNORM_REQUIRED_COLUMNS - set(reader.fieldnames or ())
        if missing:
            raise ValueError(f"RxNorm catalog is missing columns: {', '.join(sorted(missing))}")

        for line, row in enumerate(reader, start=2):
            rxcui = (row.get("rxcui") or "").strip()
            term_type = (row.get("term_type") or "").strip()
            name = (row.get("name") or "").strip()
            if not rxcui.isdigit() or term_type not in {"SCD", "SBD"} or not name:
                raise ValueError(f"RxNorm catalog row {line} has invalid product data")

            try:
                raw_ingredients = json.loads(row.get("ingredients_json") or "")
            except json.JSONDecodeError as error:
                raise ValueError(f"RxNorm catalog row {line} has invalid ingredient data") from error
            if (
                not isinstance(raw_ingredients, list)
                or not raw_ingredients
                or any(not isinstance(value, str) or not value.strip() for value in raw_ingredients)
            ):
                raise ValueError(f"RxNorm catalog row {line} has no valid ingredients")

            ingredients = list(dict.fromkeys(
                SAME.get(value.strip().lower(), value.strip().lower())
                for value in raw_ingredients
            ))
            yield f"rxnorm-{rxcui}", name, ingredients
