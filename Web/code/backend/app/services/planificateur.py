"""Planificateur interne (S-06, socle).

Tâches périodiques locales, sans thread de fond : elles sont exécutées au
démarrage de l'application et à l'ouverture du tableau de bord (PRV-11), plus
à la demande explicite par leurs points d'entrée. L3-PV — les échéances
dépassées passent à `EN_RETARD`, sans jamais créer de dépense. L4-SA — la
sauvegarde automatique (SAV-04) est exécutée lorsqu'elle est due selon le
paramètre `sauvegarde_auto_frequence`. Budgets et alertes s'y brancheront de
la même façon quand leurs lots les activeront.
"""
from __future__ import annotations

import logging
from collections.abc import Callable
from datetime import datetime

from app.core.database import BaseDonnees, Database
from app.services.previsions import ServicePrevisions
from app.services.sauvegardes import ServiceSauvegardes

journal = logging.getLogger(__name__)


class Planificateur:
    def __init__(self, db: BaseDonnees, horloge: Callable[[], datetime]) -> None:
        self.db = db
        self.horloge = horloge

    def executer(self) -> dict:
        """Exécute les tâches mûres ; renvoie un compteur par tâche."""
        mises_a_jour = ServicePrevisions(self.db, self.horloge).mise_a_jour_etats()
        sauvegarde_effectuee = False
        if isinstance(self.db, Database):
            sauvegarde_effectuee = ServiceSauvegardes(self.db, self.horloge).executer_automatique().executee
        return {
            "previsions_en_retard": mises_a_jour.mises_a_jour,
            "sauvegarde_automatique": int(sauvegarde_effectuee),
        }

    def executer_sans_echo(self) -> dict | None:
        """Démarrage et tableau de bord : un échec est journalisé, jamais bloquant."""
        try:
            return self.executer()
        except Exception:
            journal.exception("Échec du planificateur interne (S-06) ; il sera réessayé au prochain passage.")
            return None
