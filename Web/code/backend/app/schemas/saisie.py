"""Corps des points d'entrée de saisie OPE-01 à OPE-04."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.communs import Entree, Montant, TexteMontant


class RevenuEntree(Entree):
    compte_id: int = Field(ge=1)
    montant: TexteMontant
    devise: str = Field(pattern=r"^[A-Z]{3}$")
    date_operation: str | None = None
    description: str | None = None
    note: str | None = None
    categorie_id: int = Field(ge=1)
    nature: Literal["REGULIER", "EXCEPTIONNEL"]
    tiers_id: int | None = Field(default=None, ge=1)
    cree_source: bool = True
    confirmer_doublon: bool = False


class SourceEntree(Entree):
    source_id: int = Field(ge=1)
    montant: TexteMontant


class PaiementInitialEntree(Entree):
    montant: TexteMontant
    devise: str | None = Field(default=None, pattern=r"^[A-Z]{3}$")
    taux: str | None = Field(default=None, max_length=24)
    date_paiement: str | None = None


class DepenseEntree(Entree):
    compte_id: int = Field(ge=1)
    montant: TexteMontant
    devise: str = Field(pattern=r"^[A-Z]{3}$")
    date_operation: str | None = None
    description: str | None = None
    note: str | None = None
    categorie_id: int = Field(ge=1)
    nature: Literal["NECESSAIRE", "UTILE", "EVITABLE", "IMPULSIVE"]
    prevision_id: int | None = Field(default=None, ge=1)
    sources: list[SourceEntree] | None = None
    taux: str | None = Field(default=None, max_length=24)
    confirmer_doublon: bool = False
    paiement_initial: PaiementInitialEntree | None = None


class SimulationEntree(Entree):
    compte_id: int = Field(ge=1)
    montant: TexteMontant
    devise: str = Field(pattern=r"^[A-Z]{3}$")
    taux: str | None = Field(default=None, max_length=24)


class TransfertEntree(Entree):
    compte_source_id: int = Field(ge=1)
    devise_source: str = Field(pattern=r"^[A-Z]{3}$")
    compte_destination_id: int = Field(ge=1)
    devise_destination: str = Field(pattern=r"^[A-Z]{3}$")
    montant: TexteMontant
    taux: str | None = Field(default=None, max_length=24)
    date_operation: str | None = None
    description: str | None = None


class OperationSortie(BaseModel):
    id: int
    type_operation: str
    date_operation: str
    description: str | None = None
    montant: Montant
    statut: str = "ACTIVE"
    categorie: dict | None = None
    compte_id: int | None = None
    nature: str | None = None
    cree_le: str


class OperationDetailSortie(BaseModel):
    operation: OperationSortie
    mouvements: list[dict] = []
    paiements: list[dict] = []
    allocations: list[dict] = []
    liens: list[dict] = []
    restant_a_payer: Montant | None = None
    depense_nette: Montant | None = None
    remboursements: list[dict] = []
    # Prévisions liées mises à jour (L3-PV : PRV-09, OPE-02/OPE-05/OPE-10 avec
    # prevision_id) ; vide quand aucune prévision n'est concernée.
    previsions: list[dict] = []
