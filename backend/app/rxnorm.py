"""Name lookup only, using RxNorm (US names). It never supplies safety rules."""
import json
from functools import lru_cache
from types import SimpleNamespace
from urllib.parse import urlencode
from urllib.request import urlopen

BASE = "https://rxnav.nlm.nih.gov/REST"
SAME = {"acetaminophen": "paracetamol"}

def get(path, **query):
    with urlopen(f"{BASE}/{path}?{urlencode(query)}", timeout=5) as r:
        return json.load(r)

@lru_cache(maxsize=2048)
def fetch(name):
    ids = get("rxcui.json", name=name, search=2).get("idGroup", {}).get("rxnormId")
    if not ids:
        return ()
    groups = get(f"rxcui/{ids[0]}/related.json", tty="IN")["relatedGroup"].get("conceptGroup", [])
    names = {c["name"].lower() for g in groups for c in g.get("conceptProperties", [])}
    return tuple(sorted({SAME.get(n, n) for n in names}))

def lookup(text):
    name = " ".join(text.split())
    if len(name) < 4:
        return None
    try:
        found = fetch(name.lower())
    except (OSError, ValueError, KeyError):
        return None  # offline or bad reply: the medicine stays unrecognised
    if not found:
        return None
    return SimpleNamespace(id="rxnorm-" + name.lower().replace(" ", "-"), name=name,
                           ingredients=list(found), external=True)
