"""Anti-doublon technique par en-tête Idempotency-Key (AR-14).

La même clé, sur le même point d'entrée, pendant 10 minutes, renvoie le résultat
déjà produit au lieu de créer une seconde fois. Deux requêtes simultanées avec la
même clé sont sérialisées : la seconde attend et reçoit le résultat de la première.
La même clé avec un autre corps est refusée. Mémoire seulement : suffisant pour un
processus local unique, perdu au redémarrage (AR-C).
"""
from __future__ import annotations

import threading
import time
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from app.core.errors import validation

DUREE_RETENTION_S = 600
LONGUEUR_MAX_CLE = 200
ENTREES_MAX = 10_000


@dataclass(frozen=True)
class ReponseMemorisee:
    statut: int
    corps: Any
    empreinte: str
    expire_a: float


class MagasinIdempotence:
    def __init__(self, horloge: Callable[[], float] = time.monotonic) -> None:
        self._horloge = horloge
        self._entrees: dict[tuple[str, str], ReponseMemorisee] = {}
        self._verrous: dict[tuple[str, str], threading.Lock] = {}
        self._verrou = threading.Lock()

    def executer(self, portee: str, cle: str, empreinte: str, action: Callable[[], tuple[int, Any]]) -> tuple[int, Any]:
        """Exécute action() une seule fois par (portée, clé) ; renvoie (statut, corps)."""
        if not cle or len(cle) > LONGUEUR_MAX_CLE:
            raise validation("En-tête Idempotency-Key invalide.", "Idempotency-Key")
        with self._verrou:
            verrou_cle = self._verrous.setdefault((portee, cle), threading.Lock())
        with verrou_cle:
            deja = self.lire(portee, cle)
            if deja is not None:
                if deja.empreinte != empreinte:
                    raise validation("Cette clé d'idempotence a déjà servi pour une autre requête.", "Idempotency-Key")
                return deja.statut, deja.corps
            try:
                statut, corps = action()  # une erreur n'est pas mémorisée : la relance reste possible
            except BaseException:
                with self._verrou:
                    if (portee, cle) not in self._entrees and self._verrous.get((portee, cle)) is verrou_cle:
                        del self._verrous[(portee, cle)]
                raise
            self._memoriser(portee, cle, statut, corps, empreinte)
            return statut, corps

    def lire(self, portee: str, cle: str) -> ReponseMemorisee | None:
        with self._verrou:
            self._purger(self._horloge())
            return self._entrees.get((portee, cle))

    def _memoriser(self, portee: str, cle: str, statut: int, corps: Any, empreinte: str) -> None:
        with self._verrou:
            self._purger(self._horloge())
            if len(self._entrees) >= ENTREES_MAX:
                plus_ancienne = min(self._entrees, key=lambda k: self._entrees[k].expire_a)
                self._oublier(plus_ancienne)
            self._entrees[(portee, cle)] = ReponseMemorisee(statut, corps, empreinte, self._horloge() + DUREE_RETENTION_S)

    def _purger(self, maintenant: float) -> None:
        for k in [k for k, v in self._entrees.items() if v.expire_a <= maintenant]:
            self._oublier(k)

    def _oublier(self, cle: tuple[str, str]) -> None:
        del self._entrees[cle]
        verrou = self._verrous.get(cle)
        if verrou is not None and not verrou.locked():
            del self._verrous[cle]
