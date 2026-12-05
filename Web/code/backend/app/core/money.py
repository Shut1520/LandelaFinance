"""Argent : type Money, conversion texte <-> unité mineure, arrondi (AR-09).

L'argent ne passe jamais par un nombre à virgule : tous les calculs se font
sur des entiers. Le texte n'existe qu'aux frontières de l'API.
"""
from __future__ import annotations

import re
from dataclasses import dataclass

from app.core.errors import validation

TAUX_ECHELLE = 10_000  # taux stocké en entier x10 000
TAUX_DECIMALES = 4
_MONTANT_RE = re.compile(r"^([0-9]+)(?:\.([0-9]+))?$", re.ASCII)
LONGUEUR_MAX_TEXTE = 24
# Plus grand montant accepté, en unité mineure : très en dessous de la limite des entiers SQLite (2^63 - 1).
MONTANT_MAX = 10**15


class DevisesDifferentes(ValueError):
    """Opération arithmétique entre deux devises différentes (ENF-023)."""


@dataclass(frozen=True, slots=True)
class Money:
    """Montant immuable : entier en unité mineure et code de devise."""

    montant_mineur: int
    devise: str

    def _verifier(self, autre: "Money") -> None:
        if not isinstance(autre, Money):
            raise TypeError("Opération possible seulement entre deux Money.")
        if autre.devise != self.devise:
            raise DevisesDifferentes(f"{self.devise} et {autre.devise} ne s'additionnent pas.")

    def __add__(self, autre: "Money") -> "Money":
        self._verifier(autre)
        return Money(self.montant_mineur + autre.montant_mineur, self.devise)

    def __sub__(self, autre: "Money") -> "Money":
        self._verifier(autre)
        return Money(self.montant_mineur - autre.montant_mineur, self.devise)

    def __neg__(self) -> "Money":
        return Money(-self.montant_mineur, self.devise)


def _decimal_vers_entier(texte: str, decimales: int, champ: str) -> int:
    if not isinstance(texte, str):
        raise validation("Le montant doit être un texte décimal, par exemple \"12.50\".", champ)
    texte = texte.strip()
    m = _MONTANT_RE.match(texte) if len(texte) <= LONGUEUR_MAX_TEXTE else None
    if m is None:
        raise validation("Format de montant invalide : chiffres et point décimal seulement.", champ)
    entiere, fraction = m.group(1), m.group(2) or ""
    if len(fraction) > decimales:
        raise validation(f"Trop de décimales : {decimales} au plus.", champ, decimales_max=decimales)
    valeur = int(entiere + fraction.ljust(decimales, "0"))
    if valeur > MONTANT_MAX:
        raise validation("Montant trop élevé.", champ)
    return valeur


def lire_montant(texte: str, decimales: int, champ: str = "montant", positif: bool = True) -> int:
    """Convertit "12.50" en 1250 pour une devise à 2 décimales. Jamais d'arrondi silencieux."""
    valeur = _decimal_vers_entier(texte, decimales, champ)
    if positif and valeur <= 0:
        raise validation("Le montant doit être strictement positif.", champ)
    return valeur


def ecrire_montant(montant_mineur: int, decimales: int) -> str:
    """Convertit 1250 en "12.50" (2 décimales) ; 35000 en "35000" (0 décimale)."""
    signe = "-" if montant_mineur < 0 else ""
    absolu = abs(montant_mineur)
    if decimales == 0:
        return f"{signe}{absolu}"
    entiere, fraction = divmod(absolu, 10**decimales)
    return f"{signe}{entiere}.{fraction:0{decimales}d}"


def lire_taux(texte: str, champ: str = "taux") -> int:
    """Convertit "2800.5" en 28 005 000 (x10 000). Le taux doit être strictement positif."""
    valeur = _decimal_vers_entier(texte, TAUX_DECIMALES, champ)
    if valeur <= 0:
        raise validation("Le taux doit être strictement positif.", champ)
    return valeur


def ecrire_taux(taux_x10000: int) -> str:
    """Convertit 28 000 000 en "2800.0000"."""
    return ecrire_montant(taux_x10000, TAUX_DECIMALES)


def _division_arrondie(numerateur: int, denominateur: int) -> int:
    """Division entière avec arrondi demi supérieur (valeurs positives)."""
    return (2 * numerateur + denominateur) // (2 * denominateur)


def convertir(
    montant_mineur: int,
    decimales_source: int,
    decimales_cible: int,
    source_est_base: bool,
    taux_x10000: int,
) -> int:
    """Convertit un montant avec un taux « 1 base = taux cible ».

    Arrondi demi supérieur à l'unité mineure de la devise cible (règle unique,
    identique à la fonction de référence des tests du schéma).
    """
    if montant_mineur < 0 or taux_x10000 <= 0:
        raise ValueError("Montant négatif ou taux non positif.")
    if source_est_base:
        numerateur = montant_mineur * taux_x10000 * 10**decimales_cible
        denominateur = 10**decimales_source * TAUX_ECHELLE
    else:
        numerateur = montant_mineur * TAUX_ECHELLE * 10**decimales_cible
        denominateur = 10**decimales_source * taux_x10000
    resultat = _division_arrondie(numerateur, denominateur)
    if resultat > MONTANT_MAX:
        raise validation("Montant converti trop élevé.", "montant")
    return resultat
