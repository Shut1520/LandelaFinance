"""Routes /comptes, /patrimoine et /devises (CPT-01 à CPT-11, DEV-01)."""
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
from app.schemas.comptes import (
    AjoutDevise, CompteDeviseSortie, CompteEntree, CompteModification, CompteSortie, Desactivation,
    DesignationEpargne, DeviseSortie, ListeComptes, ListeMouvements, PatrimoineSortie,
    SourceFinancementSortie, TypeCompte,
)
from app.services.comptes import ServiceComptes

router = APIRouter(tags=["comptes"])

IdCompte = Annotated[int, Path(ge=1, le=ENTIER_MAX)]
Periode = Literal["MOIS_COURANT", "MOIS_PRECEDENT", "SEMAINE", "ANNEE", "PERSONNALISEE"]


def service(request: Request, db: BaseDonnees = Depends(get_db)) -> ServiceComptes:
    return ServiceComptes(db, request.app.state.horloge)


Service = Annotated[ServiceComptes, Depends(service)]
Magasin = Annotated[MagasinIdempotence, Depends(get_idempotence)]


@router.get("/comptes", response_model=ListeComptes, response_model_exclude_none=True)
def lister(s: Service, actif: bool | None = None, type_compte: TypeCompte | None = None,
           limite: int | None = None, curseur: Annotated[str | None, Query(max_length=512)] = None) -> ListeComptes:
    return s.lister(actif=actif, type_compte=type_compte, limite=limite, curseur=curseur)


@router.post("/comptes", status_code=201, response_model=CompteSortie, response_model_exclude_none=True)
def creer(corps: CompteEntree, s: Service, magasin: Magasin, cle: idempotence.CleIdempotence = None) -> JSONResponse:
    return idempotence.creer(magasin, "CPT-02", cle, (corps,), lambda: s.creer(corps))


@router.get("/comptes/{compte_id}", response_model=CompteSortie, response_model_exclude_none=True)
def lire(compte_id: IdCompte, s: Service) -> CompteSortie:
    return s.lire(compte_id)


@router.patch("/comptes/{compte_id}", response_model=CompteSortie, response_model_exclude_none=True)
def modifier(compte_id: IdCompte, corps: CompteModification, s: Service) -> CompteSortie:
    return s.modifier(compte_id, corps.nom, corps.type_compte)


@router.post("/comptes/{compte_id}/devises", status_code=201, response_model=CompteDeviseSortie, response_model_exclude_none=True)
def ajouter_devise(compte_id: IdCompte, corps: AjoutDevise, s: Service, magasin: Magasin,
                   cle: idempotence.CleIdempotence = None) -> JSONResponse:
    return idempotence.creer(magasin, f"CPT-05:{compte_id}", cle, (corps,),
                             lambda: s.ajouter_devise(compte_id, corps.devise, corps.solde_initial))


@router.get("/comptes/{compte_id}/sources", response_model=list[SourceFinancementSortie])
def sources(compte_id: IdCompte, s: Service,
            devise: Annotated[str | None, Query(pattern=r"^[A-Z]{3}$")] = None,
            avec_restant_seulement: bool = False) -> list[SourceFinancementSortie]:
    return s.sources(compte_id, devise=devise, avec_restant_seulement=avec_restant_seulement)


@router.post("/comptes/{compte_id}/desactivation", response_model=CompteSortie, response_model_exclude_none=True)
def desactiver(compte_id: IdCompte, corps: Desactivation, s: Service) -> CompteSortie:
    return s.desactiver(compte_id, corps.motif)


@router.post("/comptes/{compte_id}/reactivation", response_model=CompteSortie, response_model_exclude_none=True)
def reactiver(compte_id: IdCompte, s: Service) -> CompteSortie:
    return s.reactiver(compte_id)


@router.post("/comptes/{compte_id}/designation-epargne", response_model=CompteSortie, response_model_exclude_none=True)
def designer_epargne(compte_id: IdCompte, corps: DesignationEpargne, s: Service) -> CompteSortie:
    return s.designer_epargne(compte_id, corps.est_epargne)


@router.get("/comptes/{compte_id}/mouvements", response_model=ListeMouvements, response_model_exclude_none=True)
def mouvements(compte_id: IdCompte, s: Service, devise: Annotated[str | None, Query(pattern=r"^[A-Z]{3}$")] = None,
               periode: Periode | None = None, debut: date | None = None, fin: date | None = None,
               limite: int | None = None, curseur: Annotated[str | None, Query(max_length=512)] = None) -> ListeMouvements:
    return s.releve(compte_id, devise=devise, periode=periode, debut=debut, fin=fin, limite=limite, curseur=curseur)


@router.get("/patrimoine", response_model=PatrimoineSortie, response_model_exclude_none=True)
def patrimoine(s: Service) -> PatrimoineSortie:
    return s.patrimoine()


@router.get("/devises", response_model=list[DeviseSortie], response_model_exclude_none=True)
def devises(s: Service) -> list[DeviseSortie]:
    return s.devises()
