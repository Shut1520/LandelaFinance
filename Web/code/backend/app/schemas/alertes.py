"""Corps et sorties des alertes ALE-01 à ALE-03."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.communs import Entree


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


class NotificationExterneEntree(Entree):
    canal: Literal["EMAIL", "MESSAGERIE"] | None = None
    actif: bool
    destination: str | None = Field(default=None, max_length=512)


class NotificationExterneSortie(BaseModel):
    id: int
    alerte_id: int
    canal: Literal["EMAIL", "MESSAGERIE"]
    destination: str
    statut: Literal["EN_ATTENTE", "ENVOYEE", "NON_ENVOYEE"]
    raison: str | None = None
    cree_le: str


class NotificationExterneVue(BaseModel):
    canal: Literal["EMAIL", "MESSAGERIE"] | None = None
    actif: bool
    destination: str | None = None
    envoi_actif: bool
    dernieres_notifications: list[NotificationExterneSortie]
