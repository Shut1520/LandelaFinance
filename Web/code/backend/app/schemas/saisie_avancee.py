"""Schémas de la saisie avancée : paiements (OPE-06), « À qualifier » (OPE-08/09), doublons (OPE-11/12)."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.communs import Entree, TexteMontant
from app.schemas.historique import OperationSortie


class AQualifierEntree(Entree):
    compte_id: int = Field(ge=1)
    sens: Literal["ENTREE", "SORTIE"]
    montant: TexteMontant
    devise: str = Field(pattern=r"^[A-Z]{3}$")
    date_operation: str | None = None
    description: str | None = None
    note: str | None = None


class AQualifierSortie(OperationSortie):
    # Le schéma `Operation` du contrat n'expose pas le sens du mouvement ; il est
    # déduit du signe du mouvement de compte (voir INC-23).
    sens: Literal["ENTREE", "SORTIE"]


class ListeAQualifier(BaseModel):
    elements: list[AQualifierSortie]
    curseur_suivant: str | None = None


class DecisionDoublonEntree(Entree):
    operation_a_id: int = Field(ge=1)
    operation_b_id: int = Field(ge=1)
    decision: Literal["LEGITIME", "FUSIONNEE"]


class DoublonSortie(BaseModel):
    operation_a: OperationSortie
    operation_b: OperationSortie


class DoublonDecisionSortie(DoublonSortie):
    decision: Literal["LEGITIME", "FUSIONNEE"]
