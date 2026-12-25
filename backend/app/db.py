import os
from sqlalchemy import JSON, String, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

# PostgreSQL: DATABASE_URL=postgresql+psycopg://user:pass@localhost/medpair
engine = create_engine(os.getenv("DATABASE_URL", "sqlite:///medpair.db"))

class Base(DeclarativeBase): pass

class Ingredient(Base):
    __tablename__ = "ingredients"
    name: Mapped[str] = mapped_column(String(255), primary_key=True)
    drug_class: Mapped[str] = mapped_column(String(80))
    food: Mapped[str] = mapped_column(String(300))
    flags: Mapped[str] = mapped_column(String(10))

class Product(Base):
    __tablename__ = "products"
    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    name: Mapped[str] = mapped_column(String(2500))
    ingredients: Mapped[list] = mapped_column(JSON)

class Interaction(Base):
    __tablename__ = "interactions"
    a: Mapped[str] = mapped_column(String(80), primary_key=True)
    b: Mapped[str] = mapped_column(String(80), primary_key=True)
    severity: Mapped[str] = mapped_column(String(10))
    hours_before: Mapped[int | None]
    hours_after: Mapped[int | None]
    message: Mapped[str] = mapped_column(String(500))
    source: Mapped[str] = mapped_column(String(300))
    as_of_date: Mapped[str] = mapped_column(String(10))
