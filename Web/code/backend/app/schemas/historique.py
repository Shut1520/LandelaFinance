"""Schémas HIS-01 à HIS-08."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.communs import Montant
from app.schemas.communs import Entree


class OperationSortie(BaseModel):
    id: int
    type_operation: str
    date_operation: str
    description: str | None = None
    montant: Montant
    statut: Literal["ACTIVE", "ANNULEE"]
    categorie: dict | None = None
    compte_id: int | None = None
    nature: str | None = None
    cree_le: str
    annule_le: str | None = None
    motif_annulation: str | None = None


class ListeOperations(BaseModel):
    elements: list[OperationSortie]
    curseur_suivant: str | None = None


class AllocationSortie(BaseModel):
    paiement_id: int
    source_id: int
    montant_depense: Montant
    montant_compte: Montant


class PaiementSortie(BaseModel):
    id: int
    depense_id: int
    date_paiement: str
    montant: Montant
    montant_paye: Montant | None = None
    conversion: dict | None = None
    allocations: list[AllocationSortie] = []


class OperationDetail(BaseModel):
    operation: OperationSortie
    mouvements: list[dict] = []
    paiements: list[PaiementSortie] = []
    allocations: list[AllocationSortie] = []
    liens: list[dict] = []
    restant_a_payer: Montant | None = None
    depense_nette: Montant | None = None
    remboursements: list[dict] = []


class ModificationEntree(Entree):
    date_operation: str | None = None
    description: str | None = None
    note: str | None = None
    categorie_id: int | None = Field(default=None, ge=1)
    nature: str | None = None
    montant: str | None = None
    tiers_id: int | None = Field(default=None, ge=1)
    motif_modification: str


class AnnulationEntree(Entree):
    motif: str = Field(min_length=1, max_length=500)
    confirmation: bool


class EvenementSortie(BaseModel):
    id: int
    date_heure: str
    type_evenement: str
    entite_type: str
    entite_id: int
    operation_id: int | None = None
    ancienne_valeur: dict | None = None
    nouvelle_valeur: dict | None = None
    motif: str | None = None


class ListeEvenements(BaseModel):
    elements: list[EvenementSortie]
    curseur_suivant: str | None = None


class ActionRefuseeSortie(BaseModel):
    id: int
    date_heure: str
    type_operation: str
    compte_id: int | None = None
    montant: Montant
    motif_refus: str


class ListeActionsRefusees(BaseModel):
    elements: list[ActionRefuseeSortie]
    curseur_suivant: str | None = None


class Dependances(BaseModel):
    operation_id: int
    annulable: bool
    operations_dependantes: list[OperationSortie] = []
    effets: list[str] = []


class AllocationEntree(Entree):
    paiement_id: int = Field(ge=1)
    source_id: int = Field(ge=1)
    montant: str


class ReaffectationEntree(Entree):
    allocations: list[AllocationEntree] = Field(min_length=1)
    motif: str = Field(min_length=1, max_length=500)
