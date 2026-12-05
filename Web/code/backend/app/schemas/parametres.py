"""Corps et réponses de /parametres (schéma Parametre)."""
from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


class ParametreSortie(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    cle: str
    valeur: str
    description: str | None = None
    modifie_le: str


class ParametreEntree(BaseModel):
    valeur: str = Field(max_length=100)
