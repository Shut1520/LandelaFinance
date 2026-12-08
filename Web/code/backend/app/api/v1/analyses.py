"""Routes ANA-01 (analyse des dépenses)."""
from __future__ import annotations

from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Request

from app.api.deps import get_db
from app.core.database import Database
from app.schemas.tableau import Analyse
from app.services.analyses import ServiceAnalyses

router = APIRouter(prefix="/analyses", tags=["analyses"])
Periode = Literal["MOIS_COURANT", "MOIS_PRECEDENT", "SEMAINE", "ANNEE", "PERSONNALISEE"]
Groupe = Literal["CATEGORIE", "NATURE", "COMPTE", "MOIS"]


def service(request: Request, db: Database = Depends(get_db)) -> ServiceAnalyses:
    return ServiceAnalyses(db, request.app.state.horloge)


Service = Annotated[ServiceAnalyses, Depends(service)]


@router.get("/depenses", response_model=Analyse)
def depenses(
    s: Service,
    periode: Periode | None = None,
    debut: date | None = None,
    fin: date | None = None,
    groupe: Groupe | None = None,
    net: bool = Query(True, description="Vrai : dépenses nettes des remboursements (défaut)."),
) -> Analyse:
    return s.depenses(periode, debut, fin, groupe, net)
