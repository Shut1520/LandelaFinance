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
