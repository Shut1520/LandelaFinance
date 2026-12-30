"""Routes de saisie OPE-01 à OPE-04."""
from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse

from app.api import idempotence
from app.api.deps import get_db, get_idempotence
from app.core.database import BaseDonnees
from app.core.idempotence import MagasinIdempotence
from app.schemas.saisie import (
    DepenseEntree, OperationDetailSortie, RevenuEntree, SimulationEntree, TransfertEntree,
)
from app.services.saisie import ServiceSaisie

router = APIRouter(tags=["saisie"])


def service(request: Request, db: BaseDonnees = Depends(get_db)) -> ServiceSaisie:
    return ServiceSaisie(db, request.app.state.horloge)


Service = Annotated[ServiceSaisie, Depends(service)]
Magasin = Annotated[MagasinIdempotence, Depends(get_idempotence)]


@router.post("/revenus", status_code=201, response_model=OperationDetailSortie)
def revenu(corps: RevenuEntree, s: Service, magasin: Magasin,
           cle: idempotence.CleIdempotence = None) -> JSONResponse:
    return idempotence.creer(magasin, "OPE-01", cle, (corps,), lambda: s.revenu(corps))


@router.post("/depenses", status_code=201, response_model=OperationDetailSortie)
def depense(corps: DepenseEntree, s: Service, magasin: Magasin,
            cle: idempotence.CleIdempotence = None) -> JSONResponse:
    return idempotence.creer(magasin, "OPE-02", cle, (corps,), lambda: s.depense(corps))


@router.post("/depenses/simulation")
def simulation(corps: SimulationEntree, s: Service) -> dict:
    return s.simuler_depense(corps)


@router.post("/transferts", status_code=201, response_model=OperationDetailSortie)
def transfert(corps: TransfertEntree, s: Service, magasin: Magasin,
              cle: idempotence.CleIdempotence = None) -> JSONResponse:
    return idempotence.creer(magasin, "OPE-04", cle, (corps,), lambda: s.transfert(corps))
