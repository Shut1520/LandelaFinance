"""Corps et réponses de l’API Épargne (EPA-01 à EPA-08)."""
from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.communs import CodeDevise, Entree, Montant, TexteMontant


class ObjectifEntree(Entree):
    nom: str = Field(min_length=1, max_length=100)
    cible: TexteMontant
    devise: CodeDevise
    date_limite: date | None = None
    description: str | None = Field(default=None, max_length=500)
    compte_epargne_id: int = Field(ge=1)


class ObjectifModification(Entree):
    nom: str | None = Field(default=None, min_length=1, max_length=100)
    cible: TexteMontant | None = None
    date_limite: date | None = None
    description: str | None = Field(default=None, max_length=500)


class AbandonObjectifEntree(Entree):
    motif: str | None = Field(default=None, max_length=500)


class ContributionEntree(Entree):
    compte_source_id: int = Field(ge=1)
    montant: TexteMontant
    devise: CodeDevise
    date_operation: str | None = None


class RetraitEpargneEntree(Entree):
    compte_destination_id: int = Field(ge=1)
    montant: TexteMontant
    devise: CodeDevise
    date_operation: str | None = None


class ProjectionEpargne(BaseModel):
    montant_mensuel_requis: Montant | None = None
    date_atteinte_estimee: date | None = None


class OperationEpargneSortie(BaseModel):
    operation_id: int
    sens: Literal["CONTRIBUTION", "RETRAIT"]
    date_operation: str
    montant: Montant
    statut: Literal["ACTIVE", "ANNULEE"]
    compte_source_id: int
    compte_destination_id: int


class ObjectifSortie(BaseModel):
    id: int
    nom: str
    cible: Montant
    epargne: Montant
    progression_pct: str
    date_limite: date | None = None
    description: str | None = None
    compte_epargne_id: int
    statut: Literal["EN_COURS", "ATTEINT", "ABANDONNE"]
    projection: ProjectionEpargne
    historique: list[OperationEpargneSortie] = Field(default_factory=list)


class ListeObjectifs(BaseModel):
    elements: list[ObjectifSortie]
    curseur_suivant: str | None = None


class ObjectifEpargnePart(BaseModel):
    objectif_id: int
    nom: str
    montant: Montant
    statut: Literal["EN_COURS", "ATTEINT"]


class SyntheseEpargne(BaseModel):
    fonds_disponibles: list[Montant]
    par_devise: list[Montant]
    par_objectif: list[ObjectifEpargnePart]
    epargne_libre: list[Montant]
