"""Deterministic rule engine. No LLM is involved in any safety decision."""
import re
from functools import lru_cache
from itertools import combinations
from rapidfuzz import fuzz, process, utils
from sqlalchemy import select
from sqlalchemy.orm import Session
from .db import Ingredient, Interaction, Product, engine
from .rxnorm import lookup

RANK = {"SAFE":0,"CAUTION":1,"UNKNOWN":2,"AVOID":3}
CODE = {"S":"SAFE","C":"CAUTION","A":"AVOID","U":"UNKNOWN"}
POS = dict(infant=0,child=1,adult=2,elderly=3,t1=4,t2=5,t3=6,lactation=7,kidney=8,liver=9)

def worst(values): return max(values, key=RANK.get, default="UNKNOWN")
def clean(t): return " ".join(re.sub(r"\d+(\.\d+)?\s*(mg|mcg|g)\b","",t.lower()).split())

def age_group_for(age):
    if age == 1:
        return "infant"
    if age <= 12:
        return "child"
    if age <= 64:
        return "adult"
    return "elderly"

@lru_cache(maxsize=1)
def product_index():
    with Session(engine) as s:
        products = list(s.scalars(select(Product)))
    by_name = {product.name: product for product in products}
    by_clean_name = {}
    for product in products:
        by_clean_name.setdefault(clean(product.name), product)
    return by_name, by_clean_name

def clear_product_index():
    product_index.cache_clear()

def search(q, limit=8, include_external=True):
    items, by_clean_name = product_index()
    hits = process.extract(q, items.keys(), scorer=fuzz.WRatio, processor=utils.default_process, limit=limit, score_cutoff=60)
    out = [dict(id=items[n].id,name=n,ingredients=items[n].ingredients,score=round(sc)) for n,sc,_ in hits]
    extra = lookup(clean(q)) if include_external and clean(q) not in by_clean_name else None
    if extra:
        out.append(dict(
            id=extra.id,
            name=extra.name,
            ingredients=extra.ingredients,
            score=100,
            match_type="name_only",
        ))
    return out

def resolve(text):
    """Exact names only: a fuzzy guess must be confirmed by the user, never auto-checked."""
    _, by_clean_name = product_index()
    return by_clean_name.get(clean(text)) or lookup(clean(text))

def check(names, profile):
    resolved = [(n,resolve(n)) for n in names]
    unresolved = [
        dict(input=n,suggestions=[h["name"] for h in search(n,3,include_external=False)])
        for n,p in resolved if not p
    ]
    found = [(n,p) for n,p in resolved if p]
    used = sorted({i for _,p in found for i in p.ingredients})
    with Session(engine) as s:
        info = {i:s.get(Ingredient,i) or Ingredient(name=i,drug_class=i,food="No data.",flags="U"*10) for i in used}
        duplicates, interactions, spacing, seen = [], [], [], set()
        for (n1,p1),(n2,p2) in combinations(found,2):
            for x in p1.ingredients:
                for y in p2.ingredients:
                    if x==y:
                        duplicates.append(dict(type="ingredient",value=x,inputs=[n1,n2],severity="AVOID"))
                        continue
                    a,b = sorted((x,y))
                    if info[a].drug_class==info[b].drug_class:
                        duplicates.append(dict(type="class",value=info[a].drug_class,inputs=[n1,n2],severity="CAUTION"))
                    if (a,b) in seen: continue
                    seen.add((a,b))
                    r = s.get(Interaction,(a,b))
                    if not r:
                        interactions.append(dict(a=a,b=b,severity="UNKNOWN",message="Not in dataset. Ask a pharmacist or doctor.",source=None,as_of_date=None))
                        continue
                    interactions.append({k:getattr(r,k) for k in ("a","b","severity","message","source","as_of_date")})
                    if r.hours_before is not None:
                        spacing.append(dict(drug=a,other=b,hours_before=r.hours_before,hours_after=r.hours_after,
                          text=f"Take {a} at least {r.hours_before} h before or {r.hours_after} h after {b}."))
    def status(group): return worst(CODE[info[i].flags[POS[group]]] for i in used)
    preg = profile.pregnancy
    age_group = age_group_for(profile.age)
    groups = (["t1","t2","t3"] if preg=="unsure" else [preg] if preg!="none" else [])
    groups += [g for g,on in (("lactation",profile.breastfeeding),("kidney",profile.kidney_caution),("liver",profile.liver_caution)) if on]
    patient = [dict(group="age",age=profile.age,status=status(age_group))]
    patient.extend(dict(group=g,status=status(g)) for g in groups)
    who = {label:worst(status(g) for g in gs) for label,gs in dict(infants=["infant"],children=["child"],
      pregnant=["t1","t2","t3"],breastfeeding=["lactation"],elderly=["elderly"]).items()}
    results = [r["severity"] for r in duplicates+interactions] + [p["status"] for p in patient]
    external = [p for _,p in found if getattr(p,"external",False)]
    external_matches = [
        dict(input=name,name=product.name,ingredients=product.ingredients)
        for name,product in found if getattr(product,"external",False)
    ]
    if unresolved or external or len(found)<2: results.append("UNKNOWN")
    verdict = worst(results)
    lead = dict(SAFE="No problem found in this starter dataset.",CAUTION="Take care: check the points below before combining.",
      AVOID="Do not take these together unless your doctor has told you to.",UNKNOWN="We cannot confirm this is safe. Ask a pharmacist or doctor.")[verdict]
    return dict(verdict=verdict,summary=" ".join([lead]+[f"{p.name} was identified from US names (RxNorm) as {' + '.join(p.ingredients)}. Check this matches your pack." for p in external]+[r["message"] for r in interactions if r["severity"]!="SAFE"]),
      duplicates=duplicates,interactions=interactions,spacing=spacing,food_guidance={i:info[i].food for i in used},
      patient=patient,who_can_consume=who,unresolved=unresolved,normalized_ingredients_checked=used,
      external_matches=external_matches,
      questions=["Is each medicine and dose right for me?","What times of day should I take each one?","What side effects mean I should get help?"],
      disclaimer="Not medical advice or a diagnosis. Unreviewed starter data; doses are not checked.")
