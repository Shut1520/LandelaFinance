"""Journaux techniques sans données sensibles (AR-16, ENF-018).

On n'écrit jamais les corps de requête, les paramètres de requête, les montants,
les noms de comptes ni les secrets : seulement méthode, chemin, statut et durée.
"""
from __future__ import annotations

import logging
from logging.handlers import RotatingFileHandler
from pathlib import Path

NOM_JOURNAL = "fintrack"
TAILLE_MAX_OCTETS = 1_000_000
NOMBRE_FICHIERS = 5


def configurer_journaux(dossier: Path) -> logging.Logger:
    journal = logging.getLogger(NOM_JOURNAL)
    fichier = (dossier / "fintrack.log").resolve()
    for h in list(journal.handlers):
        if isinstance(h, RotatingFileHandler):
            if Path(h.baseFilename).resolve() == fichier:
                return journal
            journal.removeHandler(h)
            h.close()
    dossier.mkdir(parents=True, exist_ok=True)
    gestionnaire = RotatingFileHandler(
        dossier / "fintrack.log", maxBytes=TAILLE_MAX_OCTETS, backupCount=NOMBRE_FICHIERS, encoding="utf-8"
    )
    gestionnaire.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s"))
    journal.addHandler(gestionnaire)
    journal.setLevel(logging.INFO)
    journal.propagate = False
    return journal


def journal() -> logging.Logger:
    return logging.getLogger(NOM_JOURNAL)
