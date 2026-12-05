"""Anti-doublon technique par en-tête Idempotency-Key (AR-14).

La même clé, sur le même point d'entrée, pendant 10 minutes, renvoie le
résultat déjà produit au lieu de créer une seconde fois. Mémoire seulement :
suffisant pour un processus local unique, perdu au redémarrage (AR-C).
"""
from __future__ import annotations

import threading
import time
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

DUREE_RETENTION_S = 600
LONGUEUR_MAX_CLE = 200


@dataclass(frozen=True)
class ReponseMemorisee:
    statut: int
    corps: Any
    expire_a: float


class MagasinIdempotence:
    def __init__(self, horloge: Callable[[], float] = time.monotonic) -> None:
        self._horloge = horloge
        self._entrees: dict[tuple[str, str], ReponseMemorisee] = {}
        self._verrou = threading.Lock()

    def lire(self, portee: str, cle: str) -> ReponseMemorisee | None:
        maintenant = self._horloge()
        with self._verrou:
            self._purger(maintenant)
            return self._entrees.get((portee, cle))

    def memoriser(self, portee: str, cle: str, statut: int, corps: Any) -> None:
        with self._verrou:
            self._entrees[(portee, cle)] = ReponseMemorisee(statut, corps, self._horloge() + DUREE_RETENTION_S)

    def _purger(self, maintenant: float) -> None:
        expirees = [k for k, v in self._entrees.items() if v.expire_a <= maintenant]
        for k in expirees:
            del self._entrees[k]
