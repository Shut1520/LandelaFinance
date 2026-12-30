"""Routes RAP-01 et RAP-02 (bilan mensuel, synthèse annuelle)."""
from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request

from app.api.deps import get_db
from app.core.database import BaseDonnees
from app.schemas.analyses import RapportMensuel, SyntheseAnnuelle
from app.services.rapports import ServiceRapports

router = APIRouter(prefix="/rapports", tags=["analyses"])


def service(request: Request, db: BaseDonnees = Depends(get_db)) -> ServiceRapports:
    return ServiceRapports(db, request.app.state.horloge)


Service = Annotated[ServiceRapports, Depends(service)]


@router.get("/mensuel", response_model=RapportMensuel)
def mensuel(s: Service, mois: str = Query(..., pattern=r"^[0-9]{4}-(0[1-9]|1[0-2])$")) -> RapportMensuel:
    return s.mensuel(mois)


@router.get("/annuel", response_model=SyntheseAnnuelle)
def annuel(s: Service, annee: int = Query(..., ge=1, le=9999)) -> SyntheseAnnuelle:
    return s.annuel(annee)
