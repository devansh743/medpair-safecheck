import pytest
from fastapi.testclient import TestClient
from app.main import app

@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c: yield c

def run(c,a,b,**p):
    return c.post("/api/check",json=dict(primary=a,co_medications=[b],patient={"age_group":"adult",**p})).json()

@pytest.mark.parametrize("a,b,p,verdict",[
    ("Crocin","Brufen",{},"SAFE"),
    ("Thyronorm","Tums",{},"CAUTION"),
    ("Ecosprin","Warfarin",{},"AVOID"),
    ("Viagra","Isosorbide Mononitrate",{},"AVOID"),
    ("Brufen","Paracetamol",{"pregnancy":"t3"},"AVOID"),
    ("Brufen","Paracetamol",{"pregnancy":"unsure"},"AVOID"),
    ("Cetirizine","Metformin",{},"UNKNOWN"),
    ("Paracetamol","Madeupazole",{},"UNKNOWN"),
    ("Paracetamol","Ibuprofin",{},"UNKNOWN"),
])
def test_verdicts(client,a,b,p,verdict): assert run(client,a,b,**p)["verdict"]==verdict

def test_spacing(client):
    assert run(client,"Thyronorm","Tums")["spacing"][0]["hours_after"]==4
    s = run(client,"Tums","Ciplox")["spacing"][0]
    assert (s["drug"],s["other"],s["hours_before"],s["hours_after"])==("calcium carbonate","ciprofloxacin",6,2)

def test_combination_duplicate(client):
    r = run(client,"Combiflam","Dolo 650")
    assert r["verdict"]=="AVOID" and r["duplicates"][0]["value"]=="paracetamol"

def test_endpoints(client):
    assert client.get("/api/drugs/search?q=combiflm").json()[0]["name"]=="Combiflam"
    assert client.get("/api/drugs/combiflam").status_code==200
    assert client.get("/api/drugs/nope").status_code==404
    assert client.get("/api/health").json()["status"]=="ok"
