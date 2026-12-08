"""Corps et réponses des budgets BUD-01 à BUD-06."""
from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.communs import Entree, Montant, TexteMontant


class LimiteCategorieEntree(Entree):
    categorie_id: int = Field(ge=1)
    montant: TexteMontant


class BudgetEntree(Entree):
    libelle: str = Field(min_length=1, max_length=100)
    portee: Literal["GLOBAL", "PAR_CATEGORIE"]
    devise: str = Field(pattern=r"^[A-Z]{3}$")
    periode_debut: date
    periode_fin: date
    seuil_alerte_pct: int | None = Field(default=None, ge=1, le=100)
    montant_global: TexteMontant | None = None
    limites: list[LimiteCategorieEntree] | None = None


class BudgetModification(Entree):
    montant_global: TexteMontant | None = None
    limites: list[LimiteCategorieEntree] | None = None
    seuil_alerte_pct: int | None = Field(default=None, ge=1, le=100)
    motif: str = Field(min_length=1, max_length=500)


class BudgetLimiteSortie(BaseModel):
    categorie_id: int
    categorie: str
    montant: Montant


class BudgetVersionSortie(BaseModel):
    numero: int
    montant_global: Montant | None = None
    limites: list[BudgetLimiteSortie] = []
    valide_du: str
    valide_au: str | None = None
    motif: str | None = None


class BudgetSortie(BaseModel):
    id: int
    libelle: str
    portee: Literal["GLOBAL", "PAR_CATEGORIE"]
    devise: str
    periode_debut: str
    periode_fin: str
    seuil_alerte_pct: int | None = None
    statut: Literal["ACTIF", "CLOTURE"]
    version: BudgetVersionSortie
    versions: list[BudgetVersionSortie] = []


class ListeBudgets(BaseModel):
    elements: list[BudgetSortie]
    curseur_suivant: str | None = None


class SuiviCategorieSortie(BaseModel):
    categorie_id: int
    categorie: str
    depense: Montant
    limite: Montant
    reste: Montant
    consommation_pct: str


class SuiviBudget(BaseModel):
    budget_id: int
    depense: Montant
    limite: Montant
    reste: Montant
    consommation_pct: str
    par_categorie: list[SuiviCategorieSortie] = []
    projection_fin_periode: Montant
