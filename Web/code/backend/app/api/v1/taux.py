"""Routes /taux-change et /conversions/simulation (FXR-01 à FXR-04)."""
from __future__ import annotations

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import JSONResponse

from app.api import idempotence
from app.api.deps import get_db, get_idempotence
from app.api.v1.comptes import Periode
from app.core.database import BaseDonnees
from app.core.idempotence import MagasinIdempotence
from app.schemas.taux import ConversionSortie, ListeTaux, SimulationEntree, TauxEntree, TauxSortie
from app.services.taux import ServiceTaux

router = APIRouter(tags=["taux"])


def service(request: Request, db: BaseDonnees = Depends(get_db)) -> ServiceTaux:
    return ServiceTaux(db, request.app.state.horloge)


Service = Annotated[ServiceTaux, Depends(service)]


@router.get("/taux-change/courant", response_model=TauxSortie, response_model_exclude_none=True)
def courant(s: Service) -> TauxSortie:
    return s.courant()


@router.post("/taux-change", status_code=201, response_model=TauxSortie, response_model_exclude_none=True)
def fixer(corps: TauxEntree, s: Service, magasin: Annotated[MagasinIdempotence, Depends(get_idempotence)],
          cle: idempotence.CleIdempotence = None) -> JSONResponse:
    return idempotence.creer(magasin, "FXR-02", cle, (corps,), lambda: s.fixer(corps.taux, corps.motif))


@router.get("/taux-change", response_model=ListeTaux, response_model_exclude_none=True)
def historique(s: Service, periode: Periode | None = None, debut: date | None = None, fin: date | None = None,
               limite: int | None = None, curseur: Annotated[str | None, Query(max_length=512)] = None) -> ListeTaux:
    return s.historique(periode=periode, debut=debut, fin=fin, limite=limite, curseur=curseur)


@router.post("/conversions/simulation", response_model=ConversionSortie, response_model_exclude_none=True)
def simuler(corps: SimulationEntree, s: Service) -> ConversionSortie:
    return s.simuler(corps.montant, corps.devise_source, corps.devise_cible, corps.taux)
