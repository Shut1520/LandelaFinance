"""Routes HIST-01 à HIST-08."""
from __future__ import annotations

from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Path, Query, Request

from app.api.deps import get_db
from app.core.database import BaseDonnees
from app.core.pagination import ENTIER_MAX
from app.schemas.historique import (
    AnnulationEntree, Dependances, ListeActionsRefusees, ListeEvenements,
    ListeOperations, ModificationEntree, OperationDetail, ReaffectationEntree,
)
from app.services.historique_operations import ServiceHistoriqueOperations

router = APIRouter(tags=["historique"])
IdOperation = Annotated[int, Path(ge=1, le=ENTIER_MAX)]
Tri = Literal["DATE_DESC", "DATE_ASC", "MONTANT_DESC", "MONTANT_ASC"]
Statut = Literal["ACTIVE", "ANNULEE"]
Periode = Literal["MOIS_COURANT", "MOIS_PRECEDENT", "SEMAINE", "ANNEE", "PERSONNALISEE"]


def service(request: Request, db: BaseDonnees = Depends(get_db)) -> ServiceHistoriqueOperations:
    return ServiceHistoriqueOperations(db, request.app.state.horloge)


Service = Annotated[ServiceHistoriqueOperations, Depends(service)]


@router.get("/operations", response_model=ListeOperations)
def lister(s: Service, periode: Periode | None = None, debut: date | None = None, fin: date | None = None,
           compte_id: Annotated[int | None, Query(ge=1, le=ENTIER_MAX)] = None,
           categorie_id: Annotated[int | None, Query(ge=1, le=ENTIER_MAX)] = None,
           type_operation: str | None = None, statut: Statut | None = None,
           nature: str | None = None, montant_min: str | None = None, montant_max: str | None = None,
           devise: Annotated[str | None, Query(pattern=r"^[A-Z]{3}$")] = None,
           texte: Annotated[str | None, Query(max_length=200)] = None,
           tri: Tri | None = None, limite: int | None = None,
           curseur: Annotated[str | None, Query(max_length=512)] = None) -> ListeOperations:
    return s.lister(periode=periode, debut=debut, fin=fin, compte_id=compte_id,
                    categorie_id=categorie_id, type_operation=type_operation, statut=statut,
                    nature=nature, montant_min=montant_min, montant_max=montant_max,
                    devise=devise, texte=texte, tri=tri, limite=limite, curseur=curseur)


@router.get("/operations/{operation_id}", response_model=OperationDetail)
def detail(operation_id: IdOperation, s: Service) -> OperationDetail:
    return s.detail(operation_id)


@router.patch("/operations/{operation_id}", response_model=OperationDetail)
def modifier(operation_id: IdOperation, corps: ModificationEntree, s: Service) -> OperationDetail:
    return s.modifier(operation_id, corps)


@router.get("/operations/{operation_id}/dependances", response_model=Dependances)
def dependances(operation_id: IdOperation, s: Service) -> Dependances:
    return s.dependances(operation_id)


@router.post("/operations/{operation_id}/annulation", response_model=OperationDetail)
def annuler(operation_id: IdOperation, corps: AnnulationEntree, s: Service) -> OperationDetail:
    return s.annuler(operation_id, corps)


@router.post("/operations/{operation_id}/reaffectation-sources", response_model=OperationDetail)
def reaffecter(operation_id: IdOperation, corps: ReaffectationEntree, s: Service) -> OperationDetail:
    return s.reaffecter(operation_id, corps)


@router.get("/evenements", response_model=ListeEvenements)
def evenements(s: Service, periode: Periode | None = None, debut: date | None = None, fin: date | None = None,
               type_evenement: str | None = None, entite_type: str | None = None,
               operation_id: Annotated[int | None, Query(ge=1, le=ENTIER_MAX)] = None,
               limite: int | None = None, curseur: Annotated[str | None, Query(max_length=512)] = None) -> ListeEvenements:
    return s.evenements(periode=periode, debut=debut, fin=fin, type_evenement=type_evenement,
                        entite_type=entite_type, operation_id=operation_id, limite=limite, curseur=curseur)


@router.get("/actions-refusees", response_model=ListeActionsRefusees)
def actions_refusees(s: Service, periode: Periode | None = None, debut: date | None = None, fin: date | None = None,
                     limite: int | None = None,
                     curseur: Annotated[str | None, Query(max_length=512)] = None) -> ListeActionsRefusees:
    return s.actions_refusees(periode=periode, debut=debut, fin=fin, limite=limite, curseur=curseur)
