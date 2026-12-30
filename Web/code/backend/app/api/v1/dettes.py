"""Routes Tiers TIE-01 à TIE-03 et Dettes ENG-01 à ENG-08."""
from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Path, Query, Request
from fastapi.responses import JSONResponse

from app.api import idempotence
from app.api.deps import get_db, get_idempotence
from app.core.database import BaseDonnees
from app.core.idempotence import MagasinIdempotence
from app.core.pagination import ENTIER_MAX
from app.schemas.dettes import (
    EngagementEntree, EngagementSortie, ListeEngagements, ListeTiers,
    RemboursementEntree, TiersEntree, TiersModification, TiersSortie,
)
from app.schemas.saisie import OperationDetailSortie
from app.services.dettes import ServiceDettes

router = APIRouter(tags=["dettes"])
Id = Annotated[int, Path(ge=1, le=ENTIER_MAX)]
StatutEngagement = Literal["EN_COURS", "SOLDE", "ANNULE"]


def service(request: Request, db: BaseDonnees = Depends(get_db)) -> ServiceDettes:
    return ServiceDettes(db, request.app.state.horloge)


Service = Annotated[ServiceDettes, Depends(service)]
Magasin = Annotated[MagasinIdempotence, Depends(get_idempotence)]


@router.get("/tiers", response_model=ListeTiers)
def lister_tiers(
    s: Service,
    texte: Annotated[str | None, Query(max_length=200)] = None,
    limite: int | None = None,
    curseur: Annotated[str | None, Query(max_length=512)] = None,
) -> ListeTiers:
    return s.tiers_lister(texte, limite, curseur)


@router.post("/tiers", status_code=201, response_model=TiersSortie)
def creer_tiers(corps: TiersEntree, s: Service) -> TiersSortie:
    return s.tiers_creer(corps)


@router.patch("/tiers/{tiers_id}", response_model=TiersSortie)
def modifier_tiers(tiers_id: Id, corps: TiersModification, s: Service) -> TiersSortie:
    return s.tiers_modifier(tiers_id, corps)


@router.get("/dettes", response_model=ListeEngagements)
def lister_dettes(
    s: Service,
    statut: StatutEngagement | None = None,
    tiers_id: Annotated[int | None, Query(ge=1, le=ENTIER_MAX)] = None,
    limite: int | None = None,
    curseur: Annotated[str | None, Query(max_length=512)] = None,
) -> ListeEngagements:
    return s.engagement_lister("DETTE", statut, tiers_id, limite, curseur)


@router.post("/dettes", status_code=201, response_model=EngagementSortie)
def creer_dette(
    corps: EngagementEntree, s: Service, magasin: Magasin,
    cle: idempotence.CleIdempotence = None,
) -> JSONResponse:
    return idempotence.creer(magasin, "ENG-02", cle, (corps,), lambda: s.engagement_creer("DETTE", corps))


@router.get("/dettes/{engagement_id}", response_model=EngagementSortie)
def lire_dette(engagement_id: Id, s: Service) -> EngagementSortie:
    return s.engagement_lire("DETTE", engagement_id)


@router.post(
    "/dettes/{engagement_id}/remboursements", status_code=201,
    response_model=OperationDetailSortie,
)
def rembourser_dette(
    engagement_id: Id, corps: RemboursementEntree, s: Service, magasin: Magasin,
    cle: idempotence.CleIdempotence = None,
) -> JSONResponse:
    return idempotence.creer(
        magasin, f"ENG-04:{engagement_id}", cle, (engagement_id, corps),
        lambda: s.remboursement("DETTE", engagement_id, corps),
    )


@router.get("/creances", response_model=ListeEngagements)
def lister_creances(
    s: Service,
    statut: StatutEngagement | None = None,
    tiers_id: Annotated[int | None, Query(ge=1, le=ENTIER_MAX)] = None,
    limite: int | None = None,
    curseur: Annotated[str | None, Query(max_length=512)] = None,
) -> ListeEngagements:
    return s.engagement_lister("CREANCE", statut, tiers_id, limite, curseur)


@router.post("/creances", status_code=201, response_model=EngagementSortie)
def creer_creance(
    corps: EngagementEntree, s: Service, magasin: Magasin,
    cle: idempotence.CleIdempotence = None,
) -> JSONResponse:
    return idempotence.creer(magasin, "ENG-06", cle, (corps,), lambda: s.engagement_creer("CREANCE", corps))


@router.get("/creances/{engagement_id}", response_model=EngagementSortie)
def lire_creance(engagement_id: Id, s: Service) -> EngagementSortie:
    return s.engagement_lire("CREANCE", engagement_id)


@router.post(
    "/creances/{engagement_id}/remboursements", status_code=201,
    response_model=OperationDetailSortie,
)
def rembourser_creance(
    engagement_id: Id, corps: RemboursementEntree, s: Service, magasin: Magasin,
    cle: idempotence.CleIdempotence = None,
) -> JSONResponse:
    return idempotence.creer(
        magasin, f"ENG-08:{engagement_id}", cle, (engagement_id, corps),
        lambda: s.remboursement("CREANCE", engagement_id, corps),
    )
