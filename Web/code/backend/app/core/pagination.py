"""Pagination par limite et curseur (spécification de l'API §2, « Listes »).

Le curseur est opaque pour le client : c'est la clé de tri du dernier élément
servi, encodée en base64. Le serveur reprend juste après (pagination par clé,
stable même si des lignes s'ajoutent entre deux pages).
"""
from __future__ import annotations

import base64
import binascii
import json
from typing import Any

from app.core.errors import validation

LIMITE_DEFAUT, LIMITE_MIN, LIMITE_MAX = 50, 1, 200
LONGUEUR_MAX_CURSEUR = 512
ENTIER_MAX = 2**63 - 1  # plus grand entier SQLite


def verifier_limite(limite: int | None) -> int:
    if limite is None:
        return LIMITE_DEFAUT
    if not LIMITE_MIN <= limite <= LIMITE_MAX:
        raise validation(f"La limite doit être comprise entre {LIMITE_MIN} et {LIMITE_MAX}.", "limite")
    return limite


def encoder_curseur(cle: list[Any]) -> str:
    return base64.urlsafe_b64encode(json.dumps(cle, separators=(",", ":")).encode()).decode().rstrip("=")


def decoder_curseur(curseur: str | None, types: tuple[type, ...]) -> list[Any] | None:
    """Renvoie la clé de tri, ou None sans curseur. Un curseur altéré (longueur ou types) est une erreur de validation."""
    if curseur is None:
        return None
    try:
        if len(curseur) > LONGUEUR_MAX_CURSEUR:
            raise ValueError
        brut = base64.urlsafe_b64decode(curseur + "=" * (-len(curseur) % 4))
        cle = json.loads(brut)
        # type(v) is t : un booléen n'est pas accepté comme entier.
        if not isinstance(cle, list) or len(cle) != len(types) or not all(type(v) is t for v, t in zip(cle, types)):
            raise ValueError
        if any(type(v) is int and not 0 <= v <= ENTIER_MAX for v in cle):
            raise ValueError
        return cle
    except (ValueError, binascii.Error, UnicodeDecodeError):
        raise validation("Curseur de pagination invalide.", "curseur") from None


def page(lignes: list[Any], limite: int, cle_de) -> tuple[list[Any], str | None]:  # noqa: ANN001
    """`lignes` contient au plus limite + 1 éléments : le surplus signale une page suivante."""
    if len(lignes) <= limite:
        return lignes, None
    gardees = lignes[:limite]
    return gardees, encoder_curseur(cle_de(gardees[-1]))
