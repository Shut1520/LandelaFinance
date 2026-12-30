"""Notifications externes (ALE-04, ALE-05 ; UC-047, EF-AL-005).

Les notifications externes sont facultatives et désactivées par défaut.
Cette installation locale n'a pas de connecteur d'envoi configuré : quand la
configuration est active, chaque nouvelle alerte donne lieu à une ligne de
journal `NON_ENVOYEE` (raison explicite), sans jamais bloquer l'évaluation.
Un futur connecteur branchera `envoi_actif` et les statuts EN_ATTENTE/ENVOYEE.
"""
from __future__ import annotations

from collections.abc import Callable
from datetime import datetime

from sqlalchemy.orm import Session

from app.core.database import BaseDonnees
from app.core.errors import validation
from app.repositories.notifications import NotificationsRepository
from app.schemas.alertes import (
    NotificationExterneEntree,
    NotificationExterneSortie,
    NotificationExterneVue,
)

from app.utils.temps import iso_utc

RAISON_SANS_CONNECTEUR = "Envoi externe non configuré dans cette installation."
LIMITE_JOURNAL = 20


def _vers_sortie(ligne: dict) -> NotificationExterneSortie:
    return NotificationExterneSortie(
        id=int(ligne["id"]),
        alerte_id=int(ligne["alerte_id"]),
        canal=ligne["canal"],
        destination=ligne["destination"],
        statut=ligne["statut"],
        raison=ligne["raison"],
        cree_le=ligne["cree_le"],
    )


class ServiceNotifications:
    def __init__(self, db: BaseDonnees, horloge: Callable[[], datetime]) -> None:
        self.db = db
        self.horloge = horloge

    def _vue(self, s: Session) -> NotificationExterneVue:
        depot = NotificationsRepository(s)
        config = depot.lire_config()
        return NotificationExterneVue(
            canal=None if config is None else config["canal"],
            actif=False if config is None else bool(config["actif"]),
            destination=None if config is None else config["destination"],
            envoi_actif=False,
            dernieres_notifications=[_vers_sortie(r) for r in depot.dernieres(LIMITE_JOURNAL)],
        )

    def lire(self) -> NotificationExterneVue:
        with self.db.lecture() as s:
            return self._vue(s)

    def configurer(self, entree: NotificationExterneEntree) -> NotificationExterneVue:
        destination = (entree.destination or "").strip() or None
        if entree.actif and entree.canal is None:
            raise validation(
                "Le canal est requis lorsque les notifications externes sont actives.", "canal",
            )
        if entree.actif and destination is None:
            raise validation(
                "La destination est requise lorsque les notifications externes sont actives.",
                "destination",
            )
        with self.db.ecriture() as s:
            NotificationsRepository(s).enregistrer_config(entree.canal, entree.actif, destination, iso_utc(self.horloge()))
            return self._vue(s)

    def notifier_nouvelle_alerte(self, s: Session, alerte: dict) -> None:
        """Journalise la tentative pour une alerte nouvellement créée (même transaction).

        Silencieux si la configuration est inactive ou si l'alerte a déjà une
        notification : la réévaluation d'une même situation ne répète rien.
        """
        depot = NotificationsRepository(s)
        config = depot.lire_config()
        if config is None or not config["actif"] or not config["canal"] or not config["destination"]:
            return
        alerte_id = int(alerte["id"])
        if depot.existe_notification(alerte_id):
            return
        depot.creer_notification(
            alerte_id, config["canal"], config["destination"],
            "NON_ENVOYEE", RAISON_SANS_CONNECTEUR,
        )
