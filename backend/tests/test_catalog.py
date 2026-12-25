from app.catalog import parse_composition, rxnorm_catalog_products
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.db import Product, engine
from app.seed import seed


def test_parse_simple_and_combination_compositions():
    assert parse_composition("Vildagliptin 50 mg; Metformin 1000 mg") == [
        "vildagliptin",
        "metformin",
    ]
    assert parse_composition("Amoxycillin 500 mg; Paracetamol 325 mg") == [
        "amoxicillin",
        "paracetamol",
    ]
    assert parse_composition("Insulin glargine 100 units/ml") == ["insulin glargine"]
    assert parse_composition("Metformin 500 mg (slow release)") == ["metformin"]


def test_ambiguous_composition_is_not_guessed():
    assert parse_composition("Multivitamins and minerals") is None
    assert parse_composition("Povidone-iodine 5% ointment, 10% solution") is None


def test_seed_refreshes_catalog_mapping_without_dropping_products():
    seed()
    with Session(engine) as session:
        product = session.get(Product, "ab-rozu-10")
        assert product is not None
        product.ingredients = ["unverified composition: stale"]
        session.commit()

    seed()

    with Session(engine) as session:
        assert session.get(Product, "ab-rozu-10").ingredients == ["rosuvastatin"]
        assert session.get(Product, "crocin") is not None
        assert session.scalar(
            select(func.count()).select_from(Product).where(Product.id.like("rxnorm-%"))
        ) == 20_265


def test_rxnorm_prescribable_catalog_has_product_specific_ingredients():
    products = list(rxnorm_catalog_products())
    assert len(products) == 20_265
    assert (
        "rxnorm-92752",
        "Fluoroplex 1 % Topical Cream",
        ["fluorouracil"],
    ) in products
    tylenol = next(product for product in products if product[0] == "rxnorm-209387")
    assert tylenol[2] == ["paracetamol"]
