"""Paramètres de l'application (PAR-01, PAR-02) : lecture et modification validée par clé."""
from __future__ import annotations

from collections.abc import Callable

import re
from decimal import Decimal, InvalidOperation

from app.core.database import BaseDonnees
from app.core.errors import non_trouve, validation
from app.models.referentiel import Parametre
from app.repositories.parametres import DeviseRepository, ParametreRepository

PERIODES = ("MOIS_COURANT", "MOIS_PRECEDENT", "SEMAINE", "ANNEE")
# Valeurs non fixées par les documents : choix prudents, à confirmer.
FREQUENCES_SAUVEGARDE = ("QUOTIDIENNE", "HEBDOMADAIRE", "MENSUELLE")
BORNES_ENTIERES = {
    "tolerance_doublon_jours": (0, 30),
    "seuil_alerte_budget_pct": (1, 100),  # même borne que budget.seuil_alerte_pct
    "inactivite_minutes": (1, 1440),
}


def _entier_borne(cle: str) -> Callable[[str, object], str]:
    mini, maxi = BORNES_ENTIERES[cle]

    def valider(valeur: str, _s: object) -> str:
        if not valeur.isdigit() or not mini <= int(valeur) <= maxi:
            raise validation(f"Valeur attendue : un entier entre {mini} et {maxi}.", "valeur", minimum=mini, maximum=maxi)
        return str(int(valeur))
    return valider


def _parmi(valeurs: tuple[str, ...]) -> Callable[[str, object], str]:
    def valider(valeur: str, _s: object) -> str:
        if valeur not in valeurs:
            raise validation("Valeur non admise pour ce paramètre.", "valeur", valeurs_admises=list(valeurs))
        return valeur
    return valider


def _devise_active(valeur: str, s) -> str:  # noqa: ANN001
    codes = [d.code for d in DeviseRepository(s).actives()]
    if valeur not in codes:
        raise validation("Devise inconnue ou inactive.", "valeur", valeurs_admises=codes)
    return valeur


def _jours_non_ouvres(valeur: str, _s: object) -> str:
    try:
        jours = {int(mot.strip()) for mot in valeur.split(",") if mot.strip()}
    except ValueError:
        jours = set()
    if not jours or not jours <= set(range(1, 8)):
        raise validation("Jours non ouvrés attendus : entiers de 1 (lundi) à 7 (dimanche), séparés par des virgules.", "valeur")
    return ",".join(str(j) for j in sorted(jours))


_SEUIL_RE = re.compile(r"^[0-9]+(\.[0-9]{1,4})?$", re.ASCII)


def _seuil_petite_depense(valeur: str, _s: object) -> str:
    """Seuil strictement positif en devise de référence, au plus 4 décimales (contrat ANA-02)."""
    if not _SEUIL_RE.match(valeur):
        raise validation("Seuil attendu : un montant décimal positif, par exemple \"5.00\".", "valeur")
    try:
        nombre = Decimal(valeur)
    except InvalidOperation:
        raise validation("Seuil attendu : un montant décimal positif, par exemple \"5.00\".", "valeur") from None
    if nombre <= 0:
        raise validation("Le seuil doit être strictement positif.", "valeur")
    return valeur


VALIDATEURS: dict[str, Callable] = {
    "seuil_petite_depense": _seuil_petite_depense,
    "devise_reference": _devise_active,
    "periode_defaut": _parmi(PERIODES),
    "sauvegarde_auto_frequence": _parmi(FREQUENCES_SAUVEGARDE),
    "jours_non_ouvres": _jours_non_ouvres,
    **{cle: _entier_borne(cle) for cle in BORNES_ENTIERES},
}


class ServiceParametres:
    def __init__(self, db: BaseDonnees) -> None:
        self.db = db

    def lister(self) -> list[Parametre]:
        with self.db.lecture() as s:
            return ParametreRepository(s).lister()

    def modifier(self, cle: str, valeur: str) -> Parametre:
        with self.db.ecriture() as s:
            repo = ParametreRepository(s)
            p = repo.lire(cle)
            if p is None or cle not in VALIDATEURS:
                raise non_trouve("parametre", cle)
            return repo.modifier(p, VALIDATEURS[cle](valeur.strip(), s))
