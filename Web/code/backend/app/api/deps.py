"""Dépendances communes des routes (AR-04)."""
from __future__ import annotations

from fastapi import Request

from app.core.auth import NOM_COOKIE
from app.core.config import Config
from app.core.database import BaseDonnees
from app.core.idempotence import MagasinIdempotence
from app.services.auth import ServiceAuth, SessionCourante


def get_db(request: Request) -> BaseDonnees:
    return request.app.state.db


def get_config(request: Request) -> Config:
    return request.app.state.config


def get_idempotence(request: Request) -> MagasinIdempotence:
    return request.app.state.idempotence


def get_service_auth(request: Request) -> ServiceAuth:
    return ServiceAuth(request.app.state.db, request.app.state.horloge)


def exiger_session(request: Request) -> SessionCourante:
    """EF-AU-002 : toute route non publique exige une session valide (sinon NON_AUTHENTIFIE)."""
    courante = get_service_auth(request).verifier(request.cookies.get(NOM_COOKIE))
    request.state.session = courante
    return courante
