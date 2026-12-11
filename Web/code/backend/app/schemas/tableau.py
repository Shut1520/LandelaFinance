"""Schémas TDB-01 à TDB-03."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel

from app.schemas.communs import Montant
from app.schemas.taux import TauxSortie


class PeriodeSortie(BaseModel):
    periode: str
    debut: str
    fin: str


class PatrimoineSortie(BaseModel):
    par_devise: list[Montant]
    total_reference: Montant | None = None
    taux_utilise: TauxSortie | None = None


class TableauDeBord(BaseModel):
    periode: PeriodeSortie
    patrimoine: PatrimoineSortie
    fonds_disponibles: list[Montant]
    soldes_epargne: list[Montant]
    revenus: Montant | None
    depenses_nettes: Montant | None
    solde_periode: Montant | None
    epargne: Montant | None
    dettes_restantes: Montant
    creances_restantes: Montant
    a_qualifier: int
    alertes_actives: list[dict]
    budgets: list[dict]


class LigneAnalyse(BaseModel):
    groupe: str | None = None
    libelle: str | None = None
    pourcentage: str | None = None
    categorie_id: int | None = None
    categorie: str | None = None
    periode: str | None = None
    revenus: Montant | None = None
    depenses: Montant | None = None
    montant: Montant | None = None


class Analyse(BaseModel):
    periode: PeriodeSortie
    lignes: list[LigneAnalyse]
    total: Montant | None
