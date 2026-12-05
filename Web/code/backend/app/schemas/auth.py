"""Corps et réponses de /auth (contrat d'API §7.1, schéma Session)."""
from __future__ import annotations

from pydantic import BaseModel, Field

SECRET_MAX = 1024  # borne haute : évite de hacher des textes démesurés


class AccesEntree(BaseModel):
    nom_utilisateur: str = Field(max_length=200)
    mot_de_passe: str = Field(max_length=SECRET_MAX)


class ConnexionEntree(AccesEntree):
    pass


class MotDePasseEntree(BaseModel):
    mot_de_passe_actuel: str = Field(max_length=SECRET_MAX)
    nouveau_mot_de_passe: str = Field(max_length=SECRET_MAX)


class RecuperationEntree(BaseModel):
    code_recuperation: str = Field(max_length=100)
    nouveau_mot_de_passe: str = Field(max_length=SECRET_MAX)


class SessionSortie(BaseModel):
    connecte: bool
    acces_existant: bool
    nom_utilisateur: str | None = None
    expire_apres_minutes: int | None = None


class AccesSortie(SessionSortie):
    code_recuperation: str


class RecuperationSortie(BaseModel):
    nouveau_code_recuperation: str
