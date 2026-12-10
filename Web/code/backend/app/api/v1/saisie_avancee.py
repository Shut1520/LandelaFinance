"""Routes de la saisie avancée : OPE-06, OPE-08, OPE-09, OPE-11, OPE-12."""
from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query, Request
from fastapi.responses import JSONResponse

from app.api import idempotence
from app.api.deps import get_db, get_idempotence
from app.core.database import Database
from app.core.idempotence import MagasinIdempotence
from app.core.pagination import ENTIER_MAX
from app.schemas.historique import PaiementSortie
from app.schemas.saisie import OperationDetailSortie
from app.schemas.saisie_avancee import (
    AQualifierEntree, DecisionDoublonEntree, DoublonDecisionSortie, DoublonSortie, ListeAQualifier,
)
from app.services.saisie_avancee import ServiceSaisieAvancee

router = APIRouter(tags=["saisie"])


def service(request: Request, db: Database = Depends(get_db)) -> ServiceSaisieAvancee:
    return ServiceSaisieAvancee(db, request.app.state.horloge)


Service = Annotated[ServiceSaisieAvancee, Depends(service)]
Magasin = Annotated[MagasinIdempotence, Depends(get_idempotence)]
IdDepense = Annotated[int, Path(ge=1, le=ENTIER_MAX)]


@router.get("/depenses/{depense_id}/paiements", response_model=list[PaiementSortie])
def paiements(depense_id: IdDepense, s: Service) -> list[PaiementSortie]:
    return s.paiements(depense_id)


@router.post("/operations/a-qualifier", status_code=201, response_model=OperationDetailSortie)
def a_qualifier_creer(corps: AQualifierEntree, s: Service, magasin: Magasin,
                      cle: idempotence.CleIdempotence = None) -> JSONResponse:
    return idempotence.creer(magasin, "OPE-08", cle, (corps,), lambda: s.a_qualifier_creer(corps))


@router.get("/operations/a-qualifier", response_model=ListeAQualifier)
def a_qualifier_lister(s: Service, limite: int | None = None,
                       curseur: Annotated[str | None, Query(max_length=512)] = None) -> ListeAQualifier:
    return s.a_qualifier_lister(limite=limite, curseur=curseur)


@router.get("/doublons-potentiels", response_model=list[DoublonSortie])
def doublons_lister(s: Service) -> list[DoublonSortie]:
    return s.doublons_lister()


@router.post("/doublons-potentiels/decision", response_model=DoublonDecisionSortie)
def doublon_decider(corps: DecisionDoublonEntree, s: Service) -> DoublonDecisionSortie:
    return s.doublon_decider(corps)
