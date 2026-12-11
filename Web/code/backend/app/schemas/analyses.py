"""Schémas des analyses et rapports (ANA-02, ANA-03, RAP-01, RAP-02 ; contrat 1.4.0)."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel

from app.schemas.communs import Montant
from app.schemas.tableau import LigneAnalyse, PeriodeSortie


class Constat(BaseModel):
    code: str
    libelle: str
    justification: str
    montant: Montant | None = None
    pourcentage: str | None = None


class GroupePetitesDepenses(BaseModel):
    categorie_id: int
    categorie: str
    nombre: int
    montant_total: Montant | None
    pourcentage_total: str | None
    significatif: bool | None


class GroupeDepenseRepetitive(BaseModel):
    categorie_id: int
    categorie: str
    description: str
    nombre: int
    montant_total: Montant | None
    montant_moyen: Montant | None
    ecart_moyen_jours: str | None
    premiere_date: str
    derniere_date: str


class AnalyseHabitudes(BaseModel):
    periode: PeriodeSortie
    seuil_utilise: Montant
    regle_significativite: str
    total_depenses: Montant | None
    nombre_petites_depenses: int
    total_petites_depenses: Montant | None
    cumul_significatif: bool | None
    petites_depenses: list[GroupePetitesDepenses]
    depenses_repetitives: list[GroupeDepenseRepetitive]
    non_converties: int
    constats: list[Constat]


class DepassementBudget(BaseModel):
    budget_id: int
    budget_libelle: str
    categorie_id: int | None
    categorie: str | None
    limite: Montant
    depense: Montant
    depassement: Montant
    recurrent: bool


class LigneComparaison(BaseModel):
    categorie_id: int | None
    libelle: str
    montant_a: Montant | None
    montant_b: Montant | None
    variation: Montant | None
    variation_pct: str | None
    classe: Literal["HAUSSE", "BAISSE", "STABLE", "INDETERMINE"]
    classement: int | None
    plus_forte_hausse: bool
    depassement: DepassementBudget | None


class VentilationDepenses(BaseModel):
    depenses_reelles: Montant | None
    depenses_planifiees: Montant | None
    depenses_non_planifiees: Montant | None
    depenses_previsionnelles: Montant | None
    indicateur_non_planifiees_calcule: bool
    justification: str


class ComparaisonPeriodes(BaseModel):
    periode_a: PeriodeSortie
    periode_b: PeriodeSortie
    groupe: Literal["CATEGORIE", "NATURE", "COMPTE"]
    lignes: list[LigneComparaison]
    total_a: Montant | None
    total_b: Montant | None
    variation: Montant | None
    variation_pct: str | None
    plus_forte_hausse: LigneComparaison | None
    nombre_en_hausse: int
    ventilation: VentilationDepenses
    depassements: list[DepassementBudget]
    constats: list[Constat]


class LigneBudgetRapport(BaseModel):
    categorie_id: int
    categorie: str
    limite: Montant
    depense: Montant
    reste: Montant
    consommation_pct: str
    depassement: Montant | None


class BudgetRapport(BaseModel):
    budget_id: int
    libelle: str
    portee: Literal["GLOBAL", "PAR_CATEGORIE"]
    devise: str
    periode_debut: str
    periode_fin: str
    limite: Montant
    depense: Montant
    reste: Montant
    consommation_pct: str
    depassement: Montant | None
    par_categorie: list[LigneBudgetRapport]


class ComparaisonTotaux(BaseModel):
    periode_a: PeriodeSortie
    periode_b: PeriodeSortie
    revenus_a: Montant | None
    revenus_b: Montant | None
    variation_revenus: Montant | None
    variation_revenus_pct: str | None
    depenses_a: Montant | None
    depenses_b: Montant | None
    variation_depenses: Montant | None
    variation_depenses_pct: str | None
    epargne_a: Montant | None
    epargne_b: Montant | None
    variation_epargne: Montant | None
    variation_epargne_pct: str | None
    lignes: list[LigneComparaison]
    constats: list[Constat]


class RapportMensuel(BaseModel):
    mois: str
    periode: PeriodeSortie
    revenus: Montant | None
    depenses: Montant | None
    epargne: Montant | None
    solde: Montant | None
    taux_epargne: str | None
    depenses_par_categorie: list[LigneAnalyse]
    depenses_par_nature: list[LigneAnalyse]
    budgets: list[BudgetRapport]
    depassements: list[DepassementBudget]
    comparaison: ComparaisonTotaux
    constats: list[Constat]


class SyntheseMois(BaseModel):
    mois: str
    revenus: Montant | None
    depenses: Montant | None
    epargne: Montant | None
    solde: Montant | None
    taux_epargne: str | None


class TotauxRapport(BaseModel):
    revenus: Montant | None
    depenses: Montant | None
    epargne: Montant | None
    solde: Montant | None
    taux_epargne: str | None


class SyntheseAnnuelle(BaseModel):
    annee: int
    periode: PeriodeSortie
    mois: list[SyntheseMois]
    totaux: TotauxRapport
    depenses_par_categorie: list[LigneAnalyse]
    depenses_par_nature: list[LigneAnalyse]
    comparaison: ComparaisonTotaux
    constats: list[Constat]
