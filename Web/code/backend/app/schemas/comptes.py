"""Corps et réponses des routes /comptes, /patrimoine et /devises (contrat d'API §7.2)."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.communs import CodeDevise, Entree, Montant, TexteMontant
from app.schemas.taux import TauxSortie

TypeCompte = Literal["ESPECES", "BANQUE", "MONNAIE_MOBILE", "EPARGNE", "AUTRE"]
NOM_MAX = 100
MOTIF_MAX = 500



class DeviseInitiale(Entree):
    devise: CodeDevise
    solde_initial: TexteMontant = "0"


class CompteEntree(Entree):
    nom: str = Field(max_length=NOM_MAX)
    type_compte: TypeCompte
    est_epargne: bool = False
    devises: list[DeviseInitiale] = Field(min_length=1, max_length=10)


class CompteModification(Entree):
    nom: str | None = Field(default=None, max_length=NOM_MAX)
    type_compte: TypeCompte | None = None


class AjoutDevise(Entree):
    devise: CodeDevise
    solde_initial: TexteMontant = "0"


class Desactivation(Entree):
    motif: str | None = Field(default=None, max_length=MOTIF_MAX)


class DesignationEpargne(Entree):
    est_epargne: bool


class CompteDeviseSortie(BaseModel):
    devise: str
    solde: Montant
    solde_initial: Montant


class SourceFinancementSortie(BaseModel):
    id: int
    compte_id: int
    nature_source: Literal["REVENU", "EPARGNE", "DETTE", "DON", "AUTRE"]
    description: str | None = None
    total: Montant
    restant: Montant


class CompteSortie(BaseModel):
    id: int
    nom: str
    type_compte: str
    est_epargne: bool
    actif: bool
    devises: list[CompteDeviseSortie]
    cree_le: str
    desactive_le: str | None = None


class ListeComptes(BaseModel):
    elements: list[CompteSortie]
    curseur_suivant: str | None = None


class MouvementSortie(BaseModel):
    """Ligne du relevé (CPT-09). OUVERTURE : solde initial d'une devise, daté de son ajout (INC-14)."""
    nature: Literal["MOUVEMENT", "OUVERTURE"]
    id: int
    operation_id: int | None = None
    type_operation: str | None = None
    date: str
    description: str | None = None
    montant: Montant
    statut: Literal["ACTIVE", "ANNULEE"]


class ListeMouvements(BaseModel):
    elements: list[MouvementSortie]
    curseur_suivant: str | None = None


class PatrimoineSortie(BaseModel):
    par_devise: list[Montant]
    total_reference: Montant | None = None
    taux_utilise: TauxSortie | None = None


class DeviseSortie(BaseModel):
    code: str
    nom: str
    symbole: str | None = None
    decimales: int
    active: bool
