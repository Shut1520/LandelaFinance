"""Dépendances communes des routes (AR-04)."""
from __future__ import annotations

from fastapi import Request

from app.core.config import Config
from app.core.database import Database
from app.core.idempotence import MagasinIdempotence


def get_db(request: Request) -> Database:
    return request.app.state.db


def get_config(request: Request) -> Config:
    return request.app.state.config


def get_idempotence(request: Request) -> MagasinIdempotence:
    return request.app.state.idempotence
