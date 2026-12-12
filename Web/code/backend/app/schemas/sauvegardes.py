"""Schémas des sauvegardes et restaurations (SAV-01 à SAV-06 ; contrat 1.5.0)."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.communs import Entree


class SauvegardeSortie(BaseModel):
    id: int
    nom_fichier: str
    cree_le: str
    type_sauvegarde: Literal["MANUELLE", "AUTOMATIQUE", "SECURITE"]
    empreinte: str
    version_schema: int
    taille_octets: int


class ListeSauvegardes(BaseModel):
    elements: list[SauvegardeSortie]
    curseur_suivant: str | None = None


class ExecutionSauvegardeAutomatique(BaseModel):
    executee: bool
    sauvegarde: SauvegardeSortie | None


class RestaurationEntree(Entree):
    sauvegarde_id: int = Field(ge=1, le=2**63 - 1)
    confirmation: bool


class RestaurationSortie(BaseModel):
    id: int
    sauvegarde_id: int
    sauvegarde_securite_id: int
    date_heure: str
    resultat: str


class ListeRestaurations(BaseModel):
    elements: list[RestaurationSortie]
    curseur_suivant: str | None = None
