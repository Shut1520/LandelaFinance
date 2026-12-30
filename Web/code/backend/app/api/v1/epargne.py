"""Routes EPA-01 à EPA-08."""
from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Path, Query, Request
from fastapi.responses import JSONResponse

from app.api import idempotence
from app.api.deps import get_db, get_idempotence
from app.core.database import BaseDonnees
from app.core.idempotence import MagasinIdempotence
from app.core.pagination import ENTIER_MAX
from app.schemas.epargne import (
    AbandonObjectifEntree, ContributionEntree, ListeObjectifs, ObjectifEntree,
    ObjectifModification, ObjectifSortie, RetraitEpargneEntree, SyntheseEpargne,
)
from app.schemas.saisie import OperationDetailSortie
from app.services.epargne import ServiceEpargne

router = APIRouter(tags=["epargne"])
IdObjectif = Annotated[int, Path(ge=1, le=ENTIER_MAX)]
StatutObjectif = Literal["EN_COURS", "ATTEINT", "ABANDONNE"]


def service(request: Request, db: BaseDonnees = Depends(get_db)) -> ServiceEpargne:
    return ServiceEpargne(db, request.app.state.horloge)


Service = Annotated[ServiceEpargne, Depends(service)]
Magasin = Annotated[MagasinIdempotence, Depends(get_idempotence)]


@router.get("/objectifs-epargne", response_model=ListeObjectifs, response_model_exclude_none=True)
def lister(
    s: Service,
    statut: StatutObjectif | None = None,
    limite: int | None = None,
    curseur: Annotated[str | None, Query(max_length=512)] = None,
) -> ListeObjectifs:
    return s.lister(statut=statut, limite=limite, curseur=curseur)


@router.post(
    "/objectifs-epargne", status_code=201, response_model=ObjectifSortie,
    response_model_exclude_none=True,
)
def creer(corps: ObjectifEntree, s: Service, magasin: Magasin,
          cle: idempotence.CleIdempotence = None) -> JSONResponse:
    return idempotence.creer(magasin, "EPA-02", cle, (corps,), lambda: s.creer(corps))


@router.get("/objectifs-epargne/{objectif_id}", response_model=ObjectifSortie, response_model_exclude_none=True)
def lire(objectif_id: IdObjectif, s: Service) -> ObjectifSortie:
    return s.lire(objectif_id)


@router.patch(
    "/objectifs-epargne/{objectif_id}", response_model=ObjectifSortie,
    response_model_exclude_none=True,
)
def modifier(objectif_id: IdObjectif, corps: ObjectifModification, s: Service) -> ObjectifSortie:
    return s.modifier(objectif_id, corps)


@router.post(
    "/objectifs-epargne/{objectif_id}/abandon", response_model=ObjectifSortie,
    response_model_exclude_none=True,
)
def abandonner(objectif_id: IdObjectif, corps: AbandonObjectifEntree, s: Service) -> ObjectifSortie:
    return s.abandonner(objectif_id, corps)


@router.post(
    "/objectifs-epargne/{objectif_id}/contributions", status_code=201,
    response_model=OperationDetailSortie, response_model_exclude_none=True,
)
def contribuer(
    objectif_id: IdObjectif,
    corps: ContributionEntree,
    s: Service,
    magasin: Magasin,
    cle: idempotence.CleIdempotence = None,
) -> JSONResponse:
    return idempotence.creer(
        magasin, "EPA-06", cle, (objectif_id, corps), lambda: s.contribuer(objectif_id, corps),
    )


@router.post(
    "/objectifs-epargne/{objectif_id}/retraits", status_code=201,
    response_model=OperationDetailSortie, response_model_exclude_none=True,
)
def retirer(
    objectif_id: IdObjectif,
    corps: RetraitEpargneEntree,
    s: Service,
    magasin: Magasin,
    cle: idempotence.CleIdempotence = None,
) -> JSONResponse:
    return idempotence.creer(
        magasin, "EPA-07", cle, (objectif_id, corps), lambda: s.retirer(objectif_id, corps),
    )


@router.get("/epargne/synthese", response_model=SyntheseEpargne, response_model_exclude_none=True)
def synthese(s: Service) -> SyntheseEpargne:
    return s.synthese()
