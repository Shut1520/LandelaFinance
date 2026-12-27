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


class SourcePaiementEntree(Entree):
    source_id: int = Field(ge=1)
    montant: TexteMontant


class PaiementEntree(Entree):
    montant: TexteMontant
    devise: str = Field(pattern=r"^[A-Z]{3}$")
    taux: str | None = Field(default=None, max_length=24)
    date_paiement: str | None = None
    sources: list[SourcePaiementEntree] | None = None


class RemboursementDepenseEntree(Entree):
    compte_id: int = Field(ge=1)
    montant: TexteMontant
    devise: str = Field(pattern=r"^[A-Z]{3}$")
    date_operation: str | None = None
    description: str | None = None
    taux: str | None = Field(default=None, max_length=24)
    excedent: Literal["REFUSER", "QUALIFIER"] = "REFUSER"


class QualificationEntree(Entree):
    type_operation: Literal[
        "REVENU", "DEPENSE", "TRANSFERT",
        "REMBOURSEMENT_DEPENSE", "REMBOURSEMENT_ENGAGEMENT", "ENGAGEMENT_INITIAL",
    ]
    categorie_id: int | None = Field(default=None, ge=1)
    nature: str | None = None
    tiers_id: int | None = Field(default=None, ge=1)
    prevision_id: int | None = Field(default=None, ge=1)
    compte_contrepartie_id: int | None = Field(default=None, ge=1)
    devise_contrepartie: str | None = Field(default=None, pattern=r"^[A-Z]{3}$")
    taux: str | None = Field(default=None, max_length=24)
    depense_id: int | None = Field(default=None, ge=1)
    engagement_id: int | None = Field(default=None, ge=1)
    echeance: str | None = Field(default=None, max_length=10)


class DecisionDoublonEntree(Entree):
    operation_a_id: int = Field(ge=1)
    operation_b_id: int = Field(ge=1)
    decision: Literal["LEGITIME", "FUSIONNEE"]
    champs_a_reporter: list[Literal["NOTE", "DESCRIPTION", "CATEGORIE", "NATURE"]] = []


class OperationCompareeSortie(OperationSortie):
    note: str | None = None


class DoublonSortie(BaseModel):
    operation_a: OperationCompareeSortie
    operation_b: OperationCompareeSortie
    description_similaire: bool = False


class DoublonDecisionSortie(DoublonSortie):
    decision: Literal["LEGITIME", "FUSIONNEE"]
