"""Secrets d'accès : Argon2id, jetons de session, code de récupération, délais (AR-10, AR-11).

Rien ici ne touche la base : ce sont des fonctions pures, testables seules.
"""
from __future__ import annotations

import hashlib
import secrets

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

NOM_COOKIE = "fintrack_session"  # contrat d'API : securitySchemes.session
LONGUEUR_MIN_MOT_DE_PASSE = 10    # contrat d'API, AUT-01 : « 10 caractères minimum »

# Délai croissant après échecs consécutifs (EF-AU-005). Les documents n'en fixent pas
# les valeurs : 3 essais libres, puis 5 s doublées à chaque échec, plafonnées à 15 min.
ECHECS_TOLERES = 3
DELAI_INITIAL_S = 5
DELAI_MAX_S = 900

# Code de récupération : 16 caractères sans ambiguïté de lecture (pas de 0/O, 1/I/L), en 4 groupes de 4
# (format de la maquette Premier lancement, confirmé par l'utilisateur) : 31^16, soit environ 79 bits.
_ALPHABET_CODE = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
_GROUPES_CODE, _TAILLE_GROUPE = 4, 4

_hacheur = PasswordHasher()  # Argon2id, paramètres recommandés par argon2-cffi
# Hachage factice : vérifié quand l'utilisateur n'existe pas, pour un temps de réponse identique.
_HACHAGE_FACTICE = _hacheur.hash(secrets.token_urlsafe(16))


def hacher_secret(secret: str) -> str:
    return _hacheur.hash(secret)


def verifier_secret(hachage: str | None, secret: str) -> bool:
    try:
        return _hacheur.verify(hachage or _HACHAGE_FACTICE, secret) and hachage is not None
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def nouveau_jeton() -> str:
    return secrets.token_urlsafe(32)


def hacher_jeton(jeton: str) -> str:
    """Le jeton est aléatoire (256 bits) : SHA-256 suffit et permet la recherche par égalité."""
    return hashlib.sha256(jeton.encode("ascii")).hexdigest()


def nouveau_code_recuperation() -> str:
    groupes = ("".join(secrets.choice(_ALPHABET_CODE) for _ in range(_TAILLE_GROUPE)) for _ in range(_GROUPES_CODE))
    return "-".join(groupes)


def normaliser_code_recuperation(saisie: str) -> str:
    """Tolère minuscules, espaces et tirets oubliés."""
    brut = "".join(c for c in saisie.upper() if c.isalnum())
    return "-".join(brut[i : i + _TAILLE_GROUPE] for i in range(0, len(brut), _TAILLE_GROUPE))


def delai_pour_echecs(echecs_consecutifs: int) -> int:
    """Secondes à attendre après n échecs consécutifs (0 tant que n <= ECHECS_TOLERES)."""
    if echecs_consecutifs <= ECHECS_TOLERES:
        return 0
    return min(DELAI_INITIAL_S * 2 ** (echecs_consecutifs - ECHECS_TOLERES - 1), DELAI_MAX_S)
