"""Routes ANA-01 à ANA-03 (analyse des dépenses, habitudes, comparaison)."""
from __future__ import annotations

from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Request

from app.api.deps import get_db
from app.core.database import BaseDonnees
from app.schemas.analyses import AnalyseHabitudes, ComparaisonPeriodes
from app.schemas.tableau import Analyse
from app.services.analyses import ServiceAnalyses

router = APIRouter(prefix="/analyses", tags=["analyses"])
Periode = Literal["MOIS_COURANT", "MOIS_PRECEDENT", "SEMAINE", "ANNEE", "PERSONNALISEE"]
Groupe = Literal["CATEGORIE", "NATURE", "COMPTE", "MOIS"]
GroupeComparaison = Literal["CATEGORIE", "NATURE", "COMPTE"]


def service(request: Request, db: BaseDonnees = Depends(get_db)) -> ServiceAnalyses:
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


@router.get("/habitudes", response_model=AnalyseHabitudes)
def habitudes(
    s: Service,
    periode: Periode | None = None,
    debut: date | None = None,
    fin: date | None = None,
    seuil_petite_depense: str | None = None,
) -> AnalyseHabitudes:
    return s.habitudes(periode, debut, fin, seuil_petite_depense)


@router.get("/comparaison", response_model=ComparaisonPeriodes)
def comparaison(
    s: Service,
    debut_a: date,
    fin_a: date,
    debut_b: date,
    fin_b: date,
    groupe: GroupeComparaison | None = None,
) -> ComparaisonPeriodes:
    return s.comparer(debut_a, fin_a, debut_b, fin_b, groupe)
