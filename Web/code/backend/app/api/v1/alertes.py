"""Routes ALE-01 à ALE-05 (alertes et notifications externes)."""
from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Path, Query, Request

from app.api.deps import get_db
from app.core.database import BaseDonnees
from app.core.pagination import ENTIER_MAX
from app.schemas.alertes import (
    AlerteEvolutionSortie,
    AlerteSortie,
    ListeAlertes,
    NotificationExterneEntree,
    NotificationExterneVue,
)
from app.services.alertes import ServiceAlertes
from app.services.notifications import ServiceNotifications

router = APIRouter(prefix="/alertes", tags=["alertes"])
IdAlerte = Annotated[int, Path(ge=1, le=ENTIER_MAX)]
StatutAlerte = Literal["ACTIVE", "RESOLUE"]
NiveauAlerte = Literal["INFO", "ATTENTION", "CRITIQUE"]


def service(request: Request, db: BaseDonnees = Depends(get_db)) -> ServiceAlertes:
    return ServiceAlertes(db, request.app.state.horloge)


Service = Annotated[ServiceAlertes, Depends(service)]


@router.get("", response_model=ListeAlertes)
def lister(
    s: Service,
    statut: StatutAlerte | None = None,
    niveau: NiveauAlerte | None = None,
    limite: int | None = None,
    curseur: Annotated[str | None, Query(max_length=512)] = None,
) -> ListeAlertes:
    return s.lister(statut, niveau, limite, curseur)


@router.get("/{alerte_id}/evolution", response_model=list[AlerteEvolutionSortie])
def evolution(alerte_id: IdAlerte, s: Service) -> list[AlerteEvolutionSortie]:
    return s.evolution(alerte_id)


@router.post("/evaluation", response_model=list[AlerteSortie])
def evaluation(s: Service) -> list[AlerteSortie]:
    return s.evaluation()


notifications_router = APIRouter(prefix="/notifications-externes", tags=["alertes"])


def service_notifications(request: Request, db: BaseDonnees = Depends(get_db)) -> ServiceNotifications:
    return ServiceNotifications(db, request.app.state.horloge)


ServiceNotificationsDep = Annotated[ServiceNotifications, Depends(service_notifications)]


@notifications_router.get("", response_model=NotificationExterneVue)
def lire_notifications(s: ServiceNotificationsDep) -> NotificationExterneVue:
    return s.lire()


@notifications_router.put("", response_model=NotificationExterneVue)
def configurer_notifications(
    corps: NotificationExterneEntree, s: ServiceNotificationsDep,
) -> NotificationExterneVue:
    return s.configurer(corps)
