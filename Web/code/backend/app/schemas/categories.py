"""Corps et réponses des catégories (CAT-01 à CAT-05)."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.communs import Entree


NOM_MAX = 100


class CategorieEntree(Entree):
    nom: str = Field(min_length=1, max_length=NOM_MAX)
    sens: Literal["REVENU", "DEPENSE"]


class CategorieModification(Entree):
    nom: str = Field(min_length=1, max_length=NOM_MAX)


class CategorieSortie(BaseModel):
    id: int
    nom: str
    sens: Literal["REVENU", "DEPENSE"]
    personnalisee: bool
    active: bool


class QualificationEntree(Entree):
    nature: Literal["NECESSAIRE", "UTILE", "EVITABLE", "IMPULSIVE"]
