"""Routes des prévisions et récurrences PRV-01 à PRV-11.

`occurrences` et `mise-a-jour-etats` sont déclarées avant `/{id}` pour ne pas
être capturées par le paramètre de chemin.
"""
from __future__ import annotations

from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Path, Query, Request
from fastapi.responses import JSONResponse

from app.api import idempotence
from app.api.deps import get_db, get_idempotence
from app.core.database import BaseDonnees
from app.core.idempotence import MagasinIdempotence
from app.core.pagination import ENTIER_MAX
from app.schemas.previsions import (
    AnnulationEntree, ListePrevisions, MiseAJourEtatsSortie, PrevisionEntree,
    PrevisionModification, PrevisionSortie, RealisationEntree, ReportEntree,
)
from app.schemas.saisie import OperationDetailSortie
from app.services.previsions import ServicePrevisions

router = APIRouter(prefix="/previsions", tags=["previsions"])
IdPrevision = Annotated[int, Path(ge=1, le=ENTIER_MAX)]
EtatPrevision = Literal["PREVUE", "REALISEE", "ANNULEE", "REPORTEE", "EN_RETARD"]


def service(request: Request, db: BaseDonnees = Depends(get_db)) -> ServicePrevisions:
    return ServicePrevisions(db, request.app.state.horloge)


Service = Annotated[ServicePrevisions, Depends(service)]
Magasin = Annotated[MagasinIdempotence, Depends(get_idempotence)]


@router.get("", response_model=ListePrevisions)
def lister(
    s: Service,
    etat: EtatPrevision | None = None,
    du: date | None = None,
    au: date | None = None,
    limite: int | None = None,
    curseur: Annotated[str | None, Query(max_length=512)] = None,
) -> ListePrevisions:
    return s.lister(etat, du, au, limite, curseur)


@router.post("", status_code=201, response_model=PrevisionSortie)
def creer(
    corps: PrevisionEntree, s: Service, magasin: Magasin,
    cle: idempotence.CleIdempotence = None,
) -> JSONResponse:
    return idempotence.creer(magasin, "PRV-02", cle, (corps,), lambda: s.creer(corps))


@router.get("/occurrences", response_model=list[PrevisionSortie])
def occurrences(s: Service, du: date, au: date) -> list[PrevisionSortie]:
    return s.occurrences(du, au)


@router.post("/mise-a-jour-etats", response_model=MiseAJourEtatsSortie)
def mise_a_jour_etats(s: Service) -> MiseAJourEtatsSortie:
    return s.mise_a_jour_etats()


@router.get("/{prevision_id}", response_model=PrevisionSortie)
def lire(prevision_id: IdPrevision, s: Service) -> PrevisionSortie:
    return s.lire(prevision_id)


@router.patch("/{prevision_id}", response_model=PrevisionSortie)
def modifier(prevision_id: IdPrevision, corps: PrevisionModification, s: Service) -> PrevisionSortie:
    return s.modifier(prevision_id, corps)


@router.post("/{prevision_id}/report", response_model=PrevisionSortie)
def reporter(prevision_id: IdPrevision, corps: ReportEntree, s: Service) -> PrevisionSortie:
    return s.reporter(prevision_id, corps)


@router.post("/{prevision_id}/suspension", response_model=PrevisionSortie)
def suspendre(prevision_id: IdPrevision, s: Service) -> PrevisionSortie:
    return s.suspendre(prevision_id)


@router.post("/{prevision_id}/reprise", response_model=PrevisionSortie)
def reprendre(prevision_id: IdPrevision, s: Service) -> PrevisionSortie:
    return s.reprendre(prevision_id)


@router.post("/{prevision_id}/annulation", response_model=PrevisionSortie)
def annuler(prevision_id: IdPrevision, corps: AnnulationEntree, s: Service) -> PrevisionSortie:
    return s.annuler(prevision_id, corps)


@router.post("/{prevision_id}/realisation", status_code=201, response_model=OperationDetailSortie)
def realiser(
    prevision_id: IdPrevision, corps: RealisationEntree, s: Service, magasin: Magasin,
    cle: idempotence.CleIdempotence = None,
) -> JSONResponse:
    return idempotence.creer(magasin, "PRV-09", cle, (corps,),
                             lambda: s.realiser(prevision_id, corps))
