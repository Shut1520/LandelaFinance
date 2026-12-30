"""Routes /parametres (PAR-01, PAR-02), avancées au lot 1."""
from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import get_db
from app.core.database import BaseDonnees
from app.schemas.parametres import ParametreEntree, ParametreSortie
from app.services.parametres import ServiceParametres

router = APIRouter(prefix="/parametres", tags=["alertes"])


@router.get("", response_model=list[ParametreSortie])
def lister(db: BaseDonnees = Depends(get_db)) -> list[ParametreSortie]:
    return [ParametreSortie.model_validate(p) for p in ServiceParametres(db).lister()]


@router.put("/{cle}", response_model=ParametreSortie)
def modifier(cle: str, corps: ParametreEntree, db: BaseDonnees = Depends(get_db)) -> ParametreSortie:
    return ParametreSortie.model_validate(ServiceParametres(db).modifier(cle, corps.valeur))
