"""Erreurs métier et leurs codes (architecture §8.1, spécification de l'API §5).

Le frontend réagit au code, jamais au texte. Le corps est toujours
{ "code": ..., "message": ..., "details": {...} }.
"""
from __future__ import annotations

from typing import Any

# Code -> statut HTTP. Liste fermée : un code inconnu est une erreur de programmation.
CODES_HTTP: dict[str, int] = {
    "NON_AUTHENTIFIE": 401,
    "IDENTIFIANTS_INVALIDES": 401,
    "DELAI_IMPOSE": 429,
    "VALIDATION": 422,
    "NON_TROUVE": 404,
    "TAUX_NON_INITIALISE": 409,
    "MOTIF_REQUIS": 422,
    "FONDS_INSUFFISANTS": 422,
    "EXCEDENT_PAIEMENT": 422,
    "EXCEDENT_REMBOURSEMENT": 422,
    "DEVISE_NON_TENUE": 422,
    "OPERATION_ANNULEE": 409,
    "COMPTE_INACTIF": 409,
    "EPARGNE_NON_VIDE": 409,
    "DOUBLON_POTENTIEL": 409,
    "ETAT_INVALIDE": 409,
    "ACCES_EXISTANT": 409,
    "CONFIRMATION_REQUISE": 422,
    "SAUVEGARDE_INVALIDE": 422,
    "REQUETE_REFUSEE": 403,
    "SECURITE_ECHEC": 500,
    "INTERNE": 500,
    "FONCTION_INDISPONIBLE": 503,
}


class ErreurMetier(Exception):
    """Erreur prévue par les règles métier, traduite en réponse JSON."""

    def __init__(self, code: str, message: str, details: dict[str, Any] | None = None) -> None:
        if code not in CODES_HTTP:
            raise ValueError(f"Code d'erreur inconnu : {code}")
        super().__init__(message)
        self.code = code
        self.message = message
        self.details = details or {}

    @property
    def statut_http(self) -> int:
        return CODES_HTTP[self.code]

    def corps(self) -> dict[str, Any]:
        return {"code": self.code, "message": self.message, "details": self.details}


def non_trouve(ressource: str, identifiant: Any) -> ErreurMetier:
    return ErreurMetier("NON_TROUVE", f"{ressource} introuvable.", {"ressource": ressource, "id": identifiant})


def validation(message: str, champ: str | None = None, **details: Any) -> ErreurMetier:
    if champ is not None:
        details["champ"] = champ
    return ErreurMetier("VALIDATION", message, details)
