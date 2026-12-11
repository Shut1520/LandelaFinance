"""Schémas des prévisions et récurrences PRV-01 à PRV-11."""
from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.communs import Entree, Montant, TexteMontant
from app.schemas.saisie import SourceEntree

Frequence = Literal["HEBDOMADAIRE", "MENSUELLE", "ANNUELLE"]
RegleJourAbsent = Literal["DERNIER_JOUR", "OMISSION"]
RegleJourNonOuvre = Literal["AUCUNE", "AVANT", "APRES"]
Portee = Literal["CETTE_OCCURRENCE", "LES_SUIVANTES"]
EtatPrevision = Literal["PREVUE", "REALISEE", "ANNULEE", "REPORTEE", "EN_RETARD"]
EtatRecurrence = Literal["ACTIVE", "SUSPENDUE", "ANNULEE"]


class RecurrenceEntree(Entree):
    frequence: Frequence
    jour_du_mois: int | None = Field(default=None, ge=1, le=31)
    regle_jour_absent: RegleJourAbsent | None = None
    regle_jour_non_ouvre: RegleJourNonOuvre = "AUCUNE"
    date_debut: date | None = None
    date_fin: date | None = None


class FraisPrevuEntree(Entree):
    libelle: str = Field(min_length=1, max_length=100)
    montant: TexteMontant


class FraisReelEntree(Entree):
    libelle: str = Field(min_length=1, max_length=100)
    montant_reel: TexteMontant


class PrevisionEntree(Entree):
    libelle: str = Field(min_length=1, max_length=100)
    montant: TexteMontant
    estimation: bool = False
    devise: str = Field(pattern=r"^[A-Z]{3}$")
    categorie_id: int = Field(ge=1)
    compte_suggere_id: int | None = Field(default=None, ge=1)
    date_echeance: date
    recurrence: RecurrenceEntree | None = None
    frais_prevus: list[FraisPrevuEntree] | None = None


class PrevisionModification(Entree):
    libelle: str | None = Field(default=None, min_length=1, max_length=100)
    montant: TexteMontant | None = None
    estimation: bool | None = None
    categorie_id: int | None = Field(default=None, ge=1)
    compte_suggere_id: int | None = Field(default=None, ge=1)
    date_echeance: date | None = None
    portee: Portee = "CETTE_OCCURRENCE"
    recurrence: RecurrenceEntree | None = None


class ReportEntree(Entree):
    date_report: date


class AnnulationEntree(Entree):
    motif: str | None = Field(default=None, max_length=500)
    portee: Portee = "CETTE_OCCURRENCE"


class RealisationEntree(Entree):
    compte_id: int = Field(ge=1)
    montant_reel: TexteMontant
    devise: str = Field(pattern=r"^[A-Z]{3}$")
    taux: str | None = Field(default=None, max_length=24)
    date_operation: str | None = None
    nature: Literal["NECESSAIRE", "UTILE", "EVITABLE", "IMPULSIVE"]
    frais: list[FraisReelEntree] | None = None
    sources: list[SourceEntree] | None = None


class RecurrenceSortie(BaseModel):
    id: int
    frequence: Frequence
    jour_du_mois: int | None = None
    regle_jour_absent: RegleJourAbsent | None = None
    regle_jour_non_ouvre: RegleJourNonOuvre
    date_debut: str
    date_fin: str | None = None
    etat: EtatRecurrence


class FraisPrevuSortie(BaseModel):
    id: int
    libelle: str
    montant_prevu: Montant
    montant_reel: Montant | None = None
    depense_id: int | None = None


class PrevisionSortie(BaseModel):
    id: int
    libelle: str
    montant: Montant
    estimation: bool
    devise: str
    categorie_id: int
    compte_suggere_id: int | None = None
    date_echeance: str
    date_theorique: str | None = None
    date_ajustee: str | None = None
    etat: EtatPrevision
    date_report: str | None = None
    montant_paye: Montant
    montant_restant: Montant
    depassement: Montant
    recurrence: RecurrenceSortie | None = None
    frais_prevus: list[FraisPrevuSortie] = []


class ListePrevisions(BaseModel):
    elements: list[PrevisionSortie]
    curseur_suivant: str | None = None


class MiseAJourEtatsSortie(BaseModel):
    mises_a_jour: int
