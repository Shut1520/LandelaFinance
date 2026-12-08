"""Corps et réponses des points d'entrée Dettes et créances."""
from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.communs import Entree, Montant, TexteMontant


class TiersEntree(Entree):
    nom: str = Field(min_length=1, max_length=100)
    type_tiers: Literal["PERSONNE", "ORGANISATION"] = "PERSONNE"
    contact: str | None = Field(default=None, max_length=200)
    note: str | None = Field(default=None, max_length=500)


class TiersModification(Entree):
    nom: str | None = Field(default=None, min_length=1, max_length=100)
    contact: str | None = Field(default=None, max_length=200)
    note: str | None = Field(default=None, max_length=500)
    actif: bool | None = None


class TiersSortie(BaseModel):
    id: int
    nom: str
    type_tiers: Literal["PERSONNE", "ORGANISATION"]
    contact: str | None = None
    note: str | None = None
    actif: bool


class ListeTiers(BaseModel):
    elements: list[TiersSortie]
    curseur_suivant: str | None = None


class EngagementEntree(Entree):
    tiers_id: int = Field(ge=1)
    montant: TexteMontant
    devise: str = Field(pattern=r"^[A-Z]{3}$")
    date_engagement: date | None = None
    echeance: date | None = None
    compte_id: int = Field(ge=1)
    description: str | None = Field(default=None, max_length=500)


class RemboursementEntree(Entree):
    compte_id: int = Field(ge=1)
    montant: TexteMontant
    devise: str = Field(pattern=r"^[A-Z]{3}$")
    date_operation: str | None = None
    taux: str | None = Field(default=None, max_length=24)
    excedent: Literal["REFUSER", "QUALIFIER"] = "REFUSER"


class EngagementSortie(BaseModel):
    id: int
    sens: Literal["DETTE", "CREANCE"]
    tiers: TiersSortie
    initial: Montant
    restant: Montant
    date_engagement: str
    echeance: date | None = None
    statut: Literal["EN_COURS", "SOLDE", "ANNULE"]
    operation_initiale_id: int


class ListeEngagements(BaseModel):
    elements: list[EngagementSortie]
    curseur_suivant: str | None = None
