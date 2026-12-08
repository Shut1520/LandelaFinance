"""Corps et sorties des alertes ALE-01 à ALE-03."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel


class AlerteEvolutionSortie(BaseModel):
    id: int
    date_heure: str
    ancien_niveau: Literal["INFO", "ATTENTION", "CRITIQUE"] | None = None
    nouveau_niveau: Literal["INFO", "ATTENTION", "CRITIQUE"]
    commentaire: str | None = None


class AlerteSortie(BaseModel):
    id: int
    type_alerte: Literal["BUDGET_SEUIL", "BUDGET_DEPASSE", "IMPULSIVES", "AUTRE"]
    budget_id: int | None = None
    niveau: Literal["INFO", "ATTENTION", "CRITIQUE"]
    message: str
    creee_le: str
    statut: Literal["ACTIVE", "RESOLUE"]
    resolue_le: str | None = None


class ListeAlertes(BaseModel):
    elements: list[AlerteSortie]
    curseur_suivant: str | None = None
