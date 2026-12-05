"""Assemblage des routes /api/v1. Chaque ressource a son fichier."""
from __future__ import annotations

from fastapi import APIRouter

PREFIXE = "/api/v1"

api_router = APIRouter(prefix=PREFIXE)
