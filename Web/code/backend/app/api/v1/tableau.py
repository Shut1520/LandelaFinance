"""Routes TDB-01 à TDB-03."""
from __future__ import annotations

from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Request

from app.api.deps import get_db
from app.core.database import BaseDonnees
from app.schemas.tableau import Analyse, TableauDeBord
from app.services.tableau import ServiceTableau

router = APIRouter(prefix="/tableau-de-bord", tags=["tableau"])
Periode = Literal["MOIS_COURANT", "MOIS_PRECEDENT", "SEMAINE", "ANNEE", "PERSONNALISEE"]
Pas = Literal["JOUR", "SEMAINE", "MOIS"]


def service(request: Request, db: BaseDonnees = Depends(get_db)) -> ServiceTableau:
    return ServiceTableau(db, request.app.state.horloge)


Service = Annotated[ServiceTableau, Depends(service)]


@router.get("", response_model=TableauDeBord)
def synthese(s: Service, periode: Periode | None = None, debut: date | None = None, fin: date | None = None) -> TableauDeBord:
    return s.synthese(periode, debut, fin)


@router.get("/repartition", response_model=Analyse)
def repartition(s: Service, periode: Periode | None = None, debut: date | None = None, fin: date | None = None) -> Analyse:
    return s.repartition(periode, debut, fin)


@router.get("/evolution", response_model=Analyse)
def evolution(s: Service, periode: Periode | None = None, debut: date | None = None, fin: date | None = None,
              pas: Pas | None = None) -> Analyse:
    return s.evolution(periode, debut, fin, pas)
