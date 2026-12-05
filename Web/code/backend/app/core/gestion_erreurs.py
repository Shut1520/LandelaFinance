"""Traduction de toutes les erreurs au format { code, message, details } (AR-12).

Le journal technique reçoit le type et la pile d'une erreur inattendue, jamais son
message : il peut contenir des valeurs (montants, noms) interdites par AR-16.
"""
from __future__ import annotations

import traceback

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.errors import ErreurMetier
from app.core.logging import journal

MESSAGE_VALIDATION = "Certaines données sont invalides."
MESSAGE_INTERNE = "Une erreur inattendue est survenue. Réessayez ; si elle persiste, consultez le journal technique."
_CODES_HTTP_STARLETTE = {
    401: ("NON_AUTHENTIFIE", "Votre session est terminée. Reconnectez-vous."),
    403: ("REQUETE_REFUSEE", "Requête refusée."),
    404: ("NON_TROUVE", "La ressource demandée n'existe pas."),
    405: ("NON_TROUVE", "Cette action n'existe pas pour cette ressource."),
}


def reponse_erreur(code: str, message: str, statut: int, details: dict | None = None) -> JSONResponse:
    return JSONResponse(status_code=statut, content={"code": code, "message": message, "details": details or {}})


def reponse_interne(request: Request, exc: BaseException) -> JSONResponse:
    pile = "".join(traceback.format_tb(exc.__traceback__))
    journal().error("Erreur inattendue sur %s %s : %s\n%s", request.method, request.url.path, type(exc).__name__, pile)
    return reponse_erreur("INTERNE", MESSAGE_INTERNE, 500)


def _champ(loc: tuple) -> str:
    # ("body", "montant") -> "montant" ; ("query", "limite") -> "limite"
    parties = [str(p) for p in loc if p not in ("body", "query", "path", "header", "cookie")]
    return ".".join(parties) or "requete"


def installer_gestion_erreurs(app: FastAPI) -> None:
    @app.exception_handler(ErreurMetier)
    async def _metier(_request: Request, exc: ErreurMetier) -> JSONResponse:
        return reponse_erreur(exc.code, exc.message, exc.statut_http, exc.details)

    @app.exception_handler(RequestValidationError)
    async def _validation(_request: Request, exc: RequestValidationError) -> JSONResponse:
        champs = [{"champ": _champ(tuple(e.get("loc", ()))), "type": e.get("type")} for e in exc.errors()]
        return reponse_erreur("VALIDATION", MESSAGE_VALIDATION, 422, {"champs": champs})

    @app.exception_handler(StarletteHTTPException)
    async def _http(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        if exc.status_code >= 500:
            return reponse_interne(request, exc)
        code, message = _CODES_HTTP_STARLETTE.get(exc.status_code, ("VALIDATION", MESSAGE_VALIDATION))
        reponse = reponse_erreur(code, message, exc.status_code)
        for nom, valeur in (exc.headers or {}).items():  # conserve Allow sur un 405
            reponse.headers[nom] = valeur
        return reponse
