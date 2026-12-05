"""Traduction de toutes les erreurs au format { code, message, details } (AR-12)."""
from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.errors import ErreurMetier
from app.core.logging import journal

MESSAGE_VALIDATION = "Certaines données sont invalides."
MESSAGE_INTERNE = "Une erreur inattendue est survenue. Réessayez ; si elle persiste, consultez le journal technique."


def reponse_erreur(code: str, message: str, statut: int, details: dict | None = None) -> JSONResponse:
    return JSONResponse(status_code=statut, content={"code": code, "message": message, "details": details or {}})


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
    async def _http(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
        if exc.status_code in (404, 405):
            return reponse_erreur("NON_TROUVE", "La ressource demandée n'existe pas.", 404)
        return reponse_erreur("INTERNE", MESSAGE_INTERNE, 500)

    @app.exception_handler(Exception)
    async def _inattendue(request: Request, exc: Exception) -> JSONResponse:
        journal().exception("Erreur inattendue sur %s %s : %s", request.method, request.url.path, type(exc).__name__)
        return reponse_erreur("INTERNE", MESSAGE_INTERNE, 500)
