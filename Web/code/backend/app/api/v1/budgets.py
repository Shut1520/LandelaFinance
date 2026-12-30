"""Routes BUD-01 à BUD-06."""
from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Path, Query, Request
from fastapi.responses import JSONResponse

from app.api import idempotence
from app.api.deps import get_db, get_idempotence
from app.core.database import BaseDonnees
from app.core.idempotence import MagasinIdempotence
from app.core.pagination import ENTIER_MAX
from app.schemas.budgets import (
    BudgetEntree, BudgetModification, BudgetSortie,
    ListeBudgets, SuiviBudget,
)
from app.services.budgets import ServiceBudgets

router = APIRouter(prefix="/budgets", tags=["budgets"])
IdBudget = Annotated[int, Path(ge=1, le=ENTIER_MAX)]
StatutBudget = Literal["ACTIF", "CLOTURE"]


def service(request: Request, db: BaseDonnees = Depends(get_db)) -> ServiceBudgets:
    return ServiceBudgets(db, request.app.state.horloge)


Service = Annotated[ServiceBudgets, Depends(service)]
Magasin = Annotated[MagasinIdempotence, Depends(get_idempotence)]


@router.get("", response_model=ListeBudgets)
def lister(
    s: Service,
    statut: StatutBudget | None = None,
    limite: int | None = None,
    curseur: Annotated[str | None, Query(max_length=512)] = None,
) -> ListeBudgets:
    return s.lister(statut, limite, curseur)


@router.post("", status_code=201, response_model=BudgetSortie)
def creer(
    corps: BudgetEntree, s: Service, magasin: Magasin,
    cle: idempotence.CleIdempotence = None,
) -> JSONResponse:
    return idempotence.creer(magasin, "BUD-02", cle, (corps,), lambda: s.creer(corps))


@router.get("/{budget_id}", response_model=BudgetSortie)
def lire(budget_id: IdBudget, s: Service) -> BudgetSortie:
    return s.lire(budget_id)


@router.post("/{budget_id}/versions", status_code=201, response_model=BudgetSortie)
def modifier(budget_id: IdBudget, corps: BudgetModification, s: Service) -> BudgetSortie:
    return s.modifier(budget_id, corps)


@router.get("/{budget_id}/suivi", response_model=SuiviBudget)
def suivi(budget_id: IdBudget, s: Service) -> SuiviBudget:
    return s.suivi(budget_id)


@router.post("/{budget_id}/cloture", response_model=BudgetSortie)
def cloturer(budget_id: IdBudget, s: Service) -> BudgetSortie:
    return s.cloturer(budget_id)
