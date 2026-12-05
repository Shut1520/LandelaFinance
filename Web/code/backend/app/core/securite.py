"""Protection des requêtes modifiantes et journal des requêtes (architecture §9).

- Refus (REQUETE_REFUSEE, 403) d'une requête modifiante dont l'en-tête Origin
  n'est pas celui de l'application. Un navigateur envoie toujours Origin sur
  ces requêtes ; son absence signifie un client hors navigateur, qui ne peut
  pas porter une attaque CSRF (le cookie SameSite=Strict complète la défense).
- Journal : méthode, chemin, statut, durée ; jamais de corps ni de paramètres.
"""
from __future__ import annotations

import time

from fastapi import FastAPI, Request

from app.core.gestion_erreurs import reponse_erreur
from app.core.logging import journal

METHODES_MODIFIANTES = frozenset({"POST", "PUT", "PATCH", "DELETE"})


def installer_securite(app: FastAPI, origines_autorisees: tuple[str, ...]) -> None:
    autorisees = frozenset(origines_autorisees)

    @app.middleware("http")
    async def _controle_origine(request: Request, call_next):  # noqa: ANN001, ANN202
        debut = time.perf_counter()
        origine = request.headers.get("origin")
        if request.method in METHODES_MODIFIANTES and origine is not None and origine not in autorisees:
            reponse = reponse_erreur("REQUETE_REFUSEE", "Requête refusée : origine non autorisée.", 403)
        else:
            reponse = await call_next(request)
        duree_ms = (time.perf_counter() - debut) * 1000
        journal().info("%s %s %s %.0fms", request.method, request.url.path, reponse.status_code, duree_ms)
        return reponse
