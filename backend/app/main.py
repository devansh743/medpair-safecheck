from contextlib import asynccontextmanager
from functools import lru_cache
from typing import Literal
from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from . import engine as rules
from .db import Ingredient, Product, engine
from .seed import VERSION, seed

class Profile(BaseModel):
    age: int = Field(ge=1, le=100)
    pregnancy: Literal["none","t1","t2","t3","unsure"] = "none"
    breastfeeding: bool = False
    kidney_caution: bool = False
    liver_caution: bool = False

class CheckRequest(BaseModel):
    primary: str = Field(min_length=1,max_length=2500)
    co_medications: list[str] = Field(min_length=1,max_length=10)
    patient: Profile

@lru_cache(maxsize=1024)
def cached(body: str):
    r = CheckRequest.model_validate_json(body)
    return rules.check([r.primary,*r.co_medications], r.patient)

@asynccontextmanager
async def lifespan(_):
    seed()
    rules.clear_product_index()
    rules.product_index()
    cached.cache_clear()
    yield

app = FastAPI(title="MedPair SafeCheck", lifespan=lifespan)

@app.get("/api/health")
def health(): return dict(status="ok",dataset_version=VERSION,clinically_reviewed=False)

@app.get("/api/drugs/search")
def drug_search(
    q: str = Query(min_length=2,max_length=2500),
    include_external: bool = True,
): return rules.search(q, include_external=include_external)

@app.get("/api/drugs/{drug_id}")
def drug(drug_id: str):
    with Session(engine) as s:
        p = s.get(Product,drug_id)
        if not p: raise HTTPException(404,"Unknown drug")
        details = []
        for n in p.ingredients:
            i = s.get(Ingredient,n)
            details.append(dict(name=n,drug_class=i.drug_class,food=i.food,
              demographics={g:rules.CODE[i.flags[x]] for g,x in rules.POS.items()}))
        return dict(id=p.id,name=p.name,ingredients=details)

@app.post("/api/check")
def check(req: CheckRequest):
    result = cached(req.model_dump_json())
    if result["unresolved"]: cached.cache_clear()  # retry failed lookups next time
    return result
