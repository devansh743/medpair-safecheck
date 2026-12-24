"""Run once from the backend folder. Adds RxNorm name lookup; seed.py is not touched."""
from pathlib import Path

RXNORM = '''"""Name lookup only, using RxNorm (US names). It never supplies safety rules."""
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
'''

EDITS = {
"app/engine.py": [
 ("from .db import Ingredient, Interaction, Product, engine",
  "from .db import Ingredient, Interaction, Product, engine\nfrom .rxnorm import lookup"),
 ("return [dict(id=items[n].id,name=n,ingredients=items[n].ingredients,score=round(sc)) for n,sc,_ in hits]",
  "out = [dict(id=items[n].id,name=n,ingredients=items[n].ingredients,score=round(sc)) for n,sc,_ in hits]\n"
  "    extra = None if any(clean(n)==clean(q) for n in items) else lookup(clean(q))\n"
  "    if extra: out.insert(0,dict(id=extra.id,name=extra.name,ingredients=extra.ingredients,score=100))\n"
  "    return out"),
 ("return next((p for p in all_products() if clean(p.name)==clean(text)), None)",
  "return next((p for p in all_products() if clean(p.name)==clean(text)), None) or lookup(clean(text))"),
 ("info = {i:s.get(Ingredient,i) for i in used}",
  'info = {i:s.get(Ingredient,i) or Ingredient(name=i,drug_class=i,food="No data.",flags="U"*10) for i in used}'),
 ('if unresolved or len(found)<2: results.append("UNKNOWN")',
  'external = [p for _,p in found if getattr(p,"external",False)]\n'
  '    if unresolved or external or len(found)<2: results.append("UNKNOWN")'),
 ('summary=" ".join([lead]+[',
  'summary=" ".join([lead]+[f"{p.name} was identified from US names (RxNorm) as {\' + \'.join(p.ingredients)}. Check this matches your pack." for p in external]+['),
],
"app/main.py": [
 ("def check(req: CheckRequest): return cached(req.model_dump_json())",
  "def check(req: CheckRequest):\n"
  "    result = cached(req.model_dump_json())\n"
  '    if result["unresolved"]: cached.cache_clear()  # retry failed lookups next time\n'
  "    return result"),
]}

changed = {}
for path, edits in EDITS.items():
    text = Path(path).read_text(encoding="utf-8")
    for old, new in edits:
        if text.count(old) != 1 or new in text:
            raise SystemExit(f"Nothing changed: {path} is not the expected version.")
        text = text.replace(old, new)
    changed[path] = text
for path, text in changed.items():
    Path(path + ".bak").write_text(Path(path).read_text(encoding="utf-8"), encoding="utf-8")
    Path(path).write_text(text, encoding="utf-8")
Path("app/rxnorm.py").write_text(RXNORM, encoding="utf-8")
print("Name lookup added.")
