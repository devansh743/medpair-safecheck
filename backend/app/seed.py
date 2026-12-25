"""STARTER DATA - NOT CLINICALLY VERIFIED. A pharmacist must review every safety rule."""
from hashlib import sha256
from sqlalchemy import inspect, select, text
from sqlalchemy.orm import Session
from .db import Base, Ingredient, Interaction, Product, engine
from .catalog import catalog_products, rxnorm_catalog_products

VERSION, AS_OF = "0.3.0-catalog-rxnorm", "2026-12-24"
# flags: infant, child, adult, elderly, T1, T2, T3, lactation, kidney, liver
# S=no specific concern, C=caution, A=avoid, U=unknown
INGREDIENTS = [
 ("paracetamol","analgesic","With or without food.","CCSSSSSSCC"),
 ("ibuprofen","NSAID","Take with food.","CCSCCAASCC"),
 ("aspirin","NSAID","Take with food.","AACCCAAACC"),
 ("amoxicillin","penicillin","With or without food.","SSSSSSSSCS"),
 ("ciprofloxacin","fluoroquinolone","Not with milk or yogurt alone.","CCSCCCCCCU"),
 ("doxycycline","tetracycline","Take with water; stay upright.","ACSSAAACSC"),
 ("clarithromycin","macrolide","Follow the label for your formulation.","CCSCAACCCC"),
 ("levothyroxine","thyroid hormone","Empty stomach, 30-60 min before breakfast.","CSSCSSSSUU"),
 ("calcium carbonate","calcium supplement","Take with food.","CSSSSSSSCU"),
 ("ferrous sulfate","iron supplement","Best on an empty stomach if tolerated.","CCSCSSSSUC"),
 ("aluminium-magnesium hydroxide","antacid","Usually after meals.","CCSCCCCSCU"),
 ("omeprazole","proton pump inhibitor","Before a meal.","CCSCSSSCSC"),
 ("cetirizine","antihistamine","With or without food.","CCSCSSSCCC"),
 ("loratadine","antihistamine","With or without food.","CCSSSSSSCC"),
 ("metformin","biguanide","Take with meals.","UCSCCCCSCC"),
 ("lisinopril","ACE inhibitor","With or without food.","CCSCAAACCU"),
 ("amlodipine","calcium channel blocker","With or without food.","UCSCCCCCSC"),
 ("simvastatin","statin","Avoid grapefruit.","UCSCAAAACA"),
 ("warfarin","anticoagulant","Keep vitamin K intake consistent.","CCCCAAASCC"),
 ("sildenafil","PDE5 inhibitor","With or without food.","CCSCCCCUCC"),
 ("isosorbide mononitrate","nitrate","Follow the label.","UUSCCCCUUU"),
]
# Extra brand/salt names. Brands vary by country: verify against the local pack.
BRANDS = {"Crocin":["paracetamol"],"Dolo 650":["paracetamol"],"Tylenol":["paracetamol"],
 "Acetaminophen":["paracetamol"],"Brufen":["ibuprofen"],"Advil":["ibuprofen"],
 "Combiflam":["ibuprofen","paracetamol"],"Ecosprin":["aspirin"],"Thyronorm":["levothyroxine"],
 "Eltroxin":["levothyroxine"],"Tums":["calcium carbonate"],"Ciplox":["ciprofloxacin"],
 "Glycomet":["metformin"],"Zyrtec":["cetirizine"],"Claritin":["loratadine"],"Viagra":["sildenafil"] ,"Calpol":["paracetamol"]}

LABEL = "Drafted from model knowledge of prescribing information; unverified"
CIP = "https://medlineplus.gov/druginfo/meds/a620017.html"
TET = "https://rightdecisions.scot.nhs.uk/media/2bee2jgi/tetracycline-and-fluoroquinolone-nteractions-reducing-antibiotic-treatment-failure-20230426.pdf"
LC = "https://medsafe.govt.nz/profs/PUArticles/June2022/Drug-drug-interaction-levothyroxine-ciprofloxacin.html"
RULES = []
def rule(a,b,sev,msg,before=None,after=None,src=LABEL):
    x,y = sorted((a,b))
    if x != a: before,after = after,before  # hours are always "x before/after y"
    RULES.append(dict(a=x,b=y,severity=sev,hours_before=before,hours_after=after,message=msg,source=src,as_of_date=AS_OF))

for m in ("calcium carbonate","ferrous sulfate","aluminium-magnesium hydroxide"):
    rule("levothyroxine",m,"CAUTION",f"{m} lowers levothyroxine absorption.",4,4,"https://my.clevelandclinic.org/health/drugs/19340-levothyroxine-capsules" if m.startswith("calcium") else LABEL)
    rule("ciprofloxacin",m,"CAUTION",f"{m} lowers ciprofloxacin absorption.",2,6,CIP if m.startswith("calcium") else LABEL)
    rule("doxycycline",m,"CAUTION",f"{m} lowers doxycycline absorption.",2,2,TET)
rule("levothyroxine","ciprofloxacin","CAUTION","Ciprofloxacin may lower levothyroxine levels.",6,6,LC)
rule("warfarin","ibuprofen","AVOID","Higher risk of serious bleeding.")
rule("warfarin","aspirin","AVOID","Higher bleeding risk unless a specialist prescribed both.")
rule("warfarin","ciprofloxacin","CAUTION","May raise INR; monitoring is needed.")
rule("warfarin","paracetamol","CAUTION","Regular use may raise INR.")
rule("aspirin","ibuprofen","CAUTION","Bleeding risk; ibuprofen can blunt low-dose aspirin's heart protection. Ask about timing.")
rule("sildenafil","isosorbide mononitrate","AVOID","Dangerous fall in blood pressure. Do not combine.")
rule("clarithromycin","simvastatin","AVOID","Risk of severe muscle damage.")
rule("amlodipine","simvastatin","CAUTION","Raises simvastatin levels; its dose is usually limited to 20 mg daily.")
rule("lisinopril","ibuprofen","CAUTION","May raise blood pressure and harm kidneys.")
for other in ("ibuprofen","cetirizine","amoxicillin"):
    rule("paracetamol",other,"SAFE","No clinically significant interaction expected at label doses.")

def seed():
    Base.metadata.create_all(engine)
    if engine.dialect.name == "postgresql":
        lengths = {"products": 2500, "ingredients": 255}
        columns = {
            table: {column["name"]: column for column in inspect(engine).get_columns(table)}
            for table in lengths
        }
        with engine.begin() as connection:
            for table, length in lengths.items():
                current = columns[table]["name"]["type"].length
                if current is not None and current < length:
                    connection.execute(text(
                        f"ALTER TABLE {table} ALTER COLUMN name TYPE VARCHAR({length})"
                    ))

    with Session(engine) as s:
        product_ids = set(s.scalars(select(Product.id)))
        ingredient_names = set(s.scalars(select(Ingredient.name)))
        for n,c,f,g in INGREDIENTS:
            if n not in ingredient_names:
                s.add(Ingredient(name=n,drug_class=c,food=f,flags=g))
                ingredient_names.add(n)
        starter_products = {**{i[0].title():[i[0]] for i in INGREDIENTS},**BRANDS}
        starter_ids = {name.lower().replace(" ","-") for name in starter_products}
        for name,ings in starter_products.items():
            product_id = name.lower().replace(" ","-")
            if product_id not in product_ids:
                s.add(Product(id=product_id,name=name,ingredients=ings))
                product_ids.add(product_id)

        for product_id,name,ingredients in catalog_products():
            for ingredient in ingredients:
                if ingredient not in ingredient_names:
                    s.add(Ingredient(
                        name=ingredient,
                        drug_class=f"unclassified-{sha256(ingredient.encode()).hexdigest()[:12]}",
                        food="No verified guidance available.",
                        flags="U"*10,
                    ))
                    ingredient_names.add(ingredient)
            product = s.get(Product,product_id)
            if product is None:
                s.add(Product(id=product_id,name=name,ingredients=ingredients))
                product_ids.add(product_id)
            elif product_id not in starter_ids:
                product.name = name
                product.ingredients = ingredients

        for product_id,name,ingredients in rxnorm_catalog_products():
            for ingredient in ingredients:
                if ingredient not in ingredient_names:
                    s.add(Ingredient(
                        name=ingredient,
                        drug_class=f"unclassified-{sha256(ingredient.encode()).hexdigest()[:12]}",
                        food="No verified guidance available.",
                        flags="U"*10,
                    ))
                    ingredient_names.add(ingredient)
            if product_id not in product_ids:
                s.add(Product(id=product_id,name=name,ingredients=ingredients))
                product_ids.add(product_id)

        for rule in RULES:
            if s.get(Interaction,(rule["a"],rule["b"])) is None:
                s.add(Interaction(**rule))
        s.commit()
