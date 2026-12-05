"""Corps et réponses des routes /taux-change et /conversions (contrat d'API §7.3)."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.communs import CodeDevise, Entree, Montant, TexteMontant

MOTIF_MAX = 500


class TauxEntree(Entree):
    taux: str = Field(max_length=24)
    motif: str | None = Field(default=None, max_length=MOTIF_MAX)


class TauxSortie(BaseModel):
    id: int
    devise_base: str
    devise_cible: str
    taux: str
    ancien_taux: str | None = None
    fixe_le: str
    motif: str | None = None


class ListeTaux(BaseModel):
    elements: list[TauxSortie]
    curseur_suivant: str | None = None


class SimulationEntree(Entree):
    montant: TexteMontant
    devise_source: CodeDevise
    devise_cible: CodeDevise
    taux: str | None = Field(default=None, max_length=24)


class ConversionSortie(BaseModel):
    source: Montant
    cible: Montant
    taux: str
    origine_taux: Literal["COURANT", "PONCTUEL"]
    taux_change_id: int | None = None
