"""Routes ALE-01 à ALE-03."""
from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Path, Query, Request

from app.api.deps import get_db
from app.core.database import Database
from app.core.pagination import ENTIER_MAX
from app.schemas.alertes import AlerteEvolutionSortie, AlerteSortie, ListeAlertes
from app.services.alertes import ServiceAlertes

router = APIRouter(prefix="/alertes", tags=["alertes"])
IdAlerte = Annotated[int, Path(ge=1, le=ENTIER_MAX)]
StatutAlerte = Literal["ACTIVE", "RESOLUE"]
NiveauAlerte = Literal["INFO", "ATTENTION", "CRITIQUE"]


def service(request: Request, db: Database = Depends(get_db)) -> ServiceAlertes:
    return ServiceAlertes(db, request.app.state.horloge)


Service = Annotated[ServiceAlertes, Depends(service)]


@router.get("", response_model=ListeAlertes)
def lister(
    s: Service,
    statut: StatutAlerte | None = None,
    niveau: NiveauAlerte | None = None,
    limite: int | None = None,
    curseur: Annotated[str | None, Query(max_length=512)] = None,
) -> ListeAlertes:
    return s.lister(statut, niveau, limite, curseur)


@router.get("/{alerte_id}/evolution", response_model=list[AlerteEvolutionSortie])
def evolution(alerte_id: IdAlerte, s: Service) -> list[AlerteEvolutionSortie]:
    return s.evolution(alerte_id)


@router.post("/evaluation", response_model=list[AlerteSortie])
def evaluation(s: Service) -> list[AlerteSortie]:
    return s.evaluation()
