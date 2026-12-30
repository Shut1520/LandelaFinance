"""Routes /categories (CAT-01 à CAT-05)."""
from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Path, Query, Request

from app.api.deps import get_db
from app.core.database import BaseDonnees
from app.core.pagination import ENTIER_MAX
from app.schemas.categories import CategorieEntree, CategorieModification, CategorieSortie, QualificationEntree
from app.services.categories import ServiceCategories

router = APIRouter(prefix="/categories", tags=["categories"])
depense_router = APIRouter(tags=["saisie"])
IdCategorie = Annotated[int, Path(ge=1, le=ENTIER_MAX)]
Sens = Literal["REVENU", "DEPENSE"]


def service(request: Request, db: BaseDonnees = Depends(get_db)) -> ServiceCategories:
    return ServiceCategories(db)


Service = Annotated[ServiceCategories, Depends(service)]


@router.get("", response_model=list[CategorieSortie], response_model_exclude_none=True)
def lister(s: Service, sens: Sens | None = None, active: bool | None = None) -> list[CategorieSortie]:
    return s.lister(sens=sens, active=active)


@router.post("", status_code=201, response_model=CategorieSortie, response_model_exclude_none=True)
def creer(corps: CategorieEntree, s: Service) -> CategorieSortie:
    return s.creer(corps.nom, corps.sens)


@router.patch("/{categorie_id}", response_model=CategorieSortie, response_model_exclude_none=True)
def modifier(categorie_id: IdCategorie, corps: CategorieModification, s: Service) -> CategorieSortie:
    return s.modifier(categorie_id, corps.nom)


@router.post("/{categorie_id}/desactivation", response_model=CategorieSortie, response_model_exclude_none=True)
def desactiver(categorie_id: IdCategorie, s: Service) -> CategorieSortie:
    return s.desactiver(categorie_id)


@router.post("/{categorie_id}/reactivation", response_model=CategorieSortie, response_model_exclude_none=True)
def reactiver(categorie_id: IdCategorie, s: Service) -> CategorieSortie:
    return s.reactiver(categorie_id)


@depense_router.post("/depenses/{depense_id}/qualification")
def qualifier_depense(depense_id: IdCategorie, corps: QualificationEntree, s: Service) -> dict:
    return s.qualifier_depense(depense_id, corps.nature)
