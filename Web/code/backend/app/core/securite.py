"""Protection des requêtes et journal des requêtes (architecture §9, AR-03, AR-16).

- Hôte : le profil local accepte 127.0.0.1 et localhost, le profil bêta son hôte HTTPS. Un autre nom (DNS rebinding : une
  page hostile fait pointer son domaine vers 127.0.0.1) est refusé, lectures comprises.
- Origine : une requête modifiante dont l'en-tête Origin n'est pas celui de l'application
  est refusée. Un navigateur envoie toujours Origin sur ces requêtes ; son absence
  signifie un client hors navigateur, qui ne peut pas porter une attaque CSRF.
- Toute réponse, y compris une erreur inattendue, reçoit les en-têtes de sécurité et
  une ligne de journal : méthode, chemin, statut, durée ; jamais de corps ni de paramètres.
"""
from __future__ import annotations

import time

from fastapi import FastAPI, Request
from starlette.responses import Response

from app.core.config import HOTES_LOCAUX, Config
from app.core.gestion_erreurs import reponse_erreur, reponse_interne
from app.core.logging import journal

METHODES_MODIFIANTES = frozenset({"POST", "PUT", "PATCH", "DELETE"})
CHEMINS_DOCUMENTATION = ("/docs", "/redoc", "/openapi.json")  # outils de développement (ENF-020)
CSP = (
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
    "font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
)
EN_TETES_SECURITE = {"X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY"}


def _hote(request: Request) -> str:
    hote = request.headers.get("host", "")
    return hote.rsplit(":", 1)[0] if not hote.startswith("[") else hote


def _refus(request: Request, config: Config) -> Response | None:
    origine = request.headers.get("origin")
    if config.beta:
        hote = request.headers.get("host", "").lower()
        if request.url.scheme != "https" or hote not in (config.beta.hote, f"{config.beta.hote}:443"):
            return reponse_erreur("REQUETE_REFUSEE", "Hôte HTTPS de l’instance bêta requis.", 403)
        if request.method in METHODES_MODIFIANTES and origine != config.beta.origine:
            return reponse_erreur("REQUETE_REFUSEE", "Origine de l’instance bêta requise.", 403)
        return None
    if _hote(request) not in HOTES_LOCAUX:
        return reponse_erreur("REQUETE_REFUSEE", "Requête refusée : hôte non autorisé.", 403)
    if request.method in METHODES_MODIFIANTES and origine is not None and origine not in config.origines_autorisees:
        return reponse_erreur("REQUETE_REFUSEE", "Requête refusée : origine non autorisée.", 403)
    return None

def _ajouter_en_tetes(request: Request, reponse: Response) -> None:
    for nom, valeur in EN_TETES_SECURITE.items():
        reponse.headers.setdefault(nom, valeur)
    chemin = request.url.path
    if not chemin.startswith(CHEMINS_DOCUMENTATION):  # Swagger UI charge ses scripts ailleurs
        reponse.headers.setdefault("Content-Security-Policy", CSP)
    if chemin.startswith("/api/"):
        reponse.headers.setdefault("Cache-Control", "no-store")  # données financières : jamais en cache


def installer_securite(app: FastAPI, config: Config) -> None:
    @app.middleware("http")
    async def _proteger(request: Request, call_next):  # noqa: ANN001, ANN202
        debut = time.perf_counter()
        reponse = _refus(request, config)
        if reponse is None:
            try:
                reponse = await call_next(request)
            except Exception as exc:  # erreur inattendue : même sortie que les autres réponses
                reponse = reponse_interne(request, exc)
        _ajouter_en_tetes(request, reponse)
        duree_ms = (time.perf_counter() - debut) * 1000
        journal().info("%s %s %s %.0fms", request.method, request.url.path, reponse.status_code, duree_ms)
        return reponse
