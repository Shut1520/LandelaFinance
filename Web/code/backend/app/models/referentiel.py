"""Tables du référentiel : devise, parametre (schema.sql §1)."""
from __future__ import annotations

from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class Devise(Base):
    __tablename__ = "devise"

    code: Mapped[str] = mapped_column(primary_key=True)
    nom: Mapped[str]
    symbole: Mapped[str | None]
    decimales: Mapped[int]
    active: Mapped[int]


class Parametre(Base):
    __tablename__ = "parametre"

    cle: Mapped[str] = mapped_column(primary_key=True)
    valeur: Mapped[str]
    description: Mapped[str | None]
    modifie_le: Mapped[str]


class Categorie(Base):
    __tablename__ = "categorie"

    id: Mapped[int] = mapped_column(primary_key=True)
    nom: Mapped[str]
    sens: Mapped[str]
    personnalisee: Mapped[int]
    active: Mapped[int]


class Operation(Base):
    __tablename__ = "operation"

    id: Mapped[int] = mapped_column(primary_key=True)
    type_operation: Mapped[str]
    date_operation: Mapped[str]
    description: Mapped[str | None]
    note: Mapped[str | None]
    montant_mineur: Mapped[int]
    devise_code: Mapped[str]
    statut: Mapped[str]
    cree_le: Mapped[str]
    annule_le: Mapped[str | None]
    motif_annulation: Mapped[str | None]
    motif_modification: Mapped[str | None]


class Depense(Base):
    __tablename__ = "depense"

    operation_id: Mapped[int] = mapped_column(primary_key=True)
    categorie_id: Mapped[int]
    nature: Mapped[str]
    prevision_id: Mapped[int | None]
