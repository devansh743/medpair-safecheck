"""Fetch openFDA label text into a review queue. It never changes the rule tables.

Usage: python ingest_openfda.py levothyroxine paracetamol
"""
import json, os, sys, time
from urllib.error import URLError
from urllib.parse import urlencode
from urllib.request import urlopen

US_NAMES = {"paracetamol": "acetaminophen"}
SECTIONS = ("boxed_warning", "contraindications", "drug_interactions", "pregnancy",
            "lactation", "pediatric_use", "geriatric_use", "warnings", "do_not_use",
            "ask_doctor", "ask_doctor_or_pharmacist", "pregnancy_or_breast_feeding")

def fetch(ingredient):
    name = US_NAMES.get(ingredient, ingredient)
    query = {"search": f'openfda.generic_name:"{name}"', "limit": 50}
    if os.getenv("OPENFDA_API_KEY"):
        query["api_key"] = os.environ["OPENFDA_API_KEY"]
    with urlopen("https://api.fda.gov/drug/label.json?" + urlencode(query), timeout=30) as r:
        results = json.load(r)["results"]
    # Skip combination products: keep labels for this ingredient alone.
    for label in results:
        names = label.get("openfda", {}).get("generic_name", [])
        if any(n.lower().split()[0] == name and " AND " not in n.upper() and "," not in n for n in names):
            return label
    return None

with open("review_queue.jsonl", "a", encoding="utf-8") as queue:
    for ingredient in (a.lower() for a in sys.argv[1:]):
        try:
            label = fetch(ingredient)
        except (URLError, KeyError, ValueError) as error:
            print(f"{ingredient}: failed ({error})")
            continue
        if not label:
            print(f"{ingredient}: no single-ingredient label found")
            continue
        queue.write(json.dumps({
            "ingredient": ingredient, "set_id": label.get("set_id"),
            "effective_time": label.get("effective_time"),
            "sections": {k: label[k] for k in SECTIONS if k in label},
            "reviewed": False, "reviewer": None}) + "\n")
        print(f"{ingredient}: queued for review")
        time.sleep(0.3)
