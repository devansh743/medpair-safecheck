from types import SimpleNamespace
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

def test_imported_brand_has_unknown_safety_data(client):
    matches = client.get("/api/drugs/search?q=ab-rozu+10").json()
    assert matches[0]["name"] == "Ab-Rozu 10"
    assert matches[0]["ingredients"] == ["rosuvastatin"]
    assert run(client,"Ab-Rozu 10","Paracetamol")["verdict"] == "UNKNOWN"

def test_ambiguous_catalog_composition_stays_unknown(client):
    matches = client.get("/api/drugs/search?q=a+to+z").json()
    assert matches[0]["name"] == "A to Z"
    assert matches[0]["ingredients"] == ["unverified composition: a to z"]
    assert run(client,"A to Z","Paracetamol")["verdict"] == "UNKNOWN"

def test_rxnorm_catalog_product_is_searchable_and_safety_stays_unknown(client):
    name = "Fluoroplex 1 % Topical Cream"
    matches = client.get("/api/drugs/search", params={"q": name}).json()
    assert matches[0]["id"] == "rxnorm-92752"
    assert matches[0]["ingredients"] == ["fluorouracil"]
    details = client.get("/api/drugs/rxnorm-92752").json()
    assert details["ingredients"][0]["demographics"]["adult"] == "UNKNOWN"
    assert run(client, name, "Paracetamol")["verdict"] == "UNKNOWN"

def test_external_name_resolution_is_returned_as_a_separate_match(client, monkeypatch):
    monkeypatch.setattr(
        "app.engine.lookup",
        lambda _name: SimpleNamespace(
            id="rxnorm-external", name="external medicine", ingredients=["fluorouracil"], external=True
        ),
    )
    result = client.post(
        "/api/check",
        json={
            "primary": "External Medicine",
            "co_medications": ["Paracetamol"],
            "patient": {"age_group": "adult"},
        },
    ).json()
    assert result["external_matches"] == [{
        "input": "External Medicine",
        "name": "external medicine",
        "ingredients": ["fluorouracil"],
    }]

def test_search_lists_product_matches_before_name_only_lookup(client, monkeypatch):
    monkeypatch.setattr(
        "app.engine.lookup",
        lambda _name: SimpleNamespace(
            id="rxnorm-fluoroplex", name="fluoroplex", ingredients=["fluorouracil"], external=True
        ),
    )
    matches = client.get("/api/drugs/search", params={"q": "Fluoroplex"}).json()
    assert matches[0]["id"] == "rxnorm-92752"
    assert matches[-1]["match_type"] == "name_only"
