"""Périodes de consultation (spécification de l'API §2, « Périodes »).

MOIS_COURANT, MOIS_PRECEDENT, SEMAINE (lundi à dimanche), ANNEE : bornes calculées
sur la date du jour (UTC) ; PERSONNALISEE : debut et fin obligatoires.
Les bornes sont des dates incluses (AAAA-MM-JJ).
"""
from __future__ import annotations

from datetime import date, timedelta

from app.core.errors import validation

PERIODES = ("MOIS_COURANT", "MOIS_PRECEDENT", "SEMAINE", "ANNEE", "PERSONNALISEE")


def _fin_du_mois(jour: date) -> date:
    premier_suivant = (jour.replace(day=28) + timedelta(days=4)).replace(day=1)
    return premier_suivant - timedelta(days=1)


def periode_choisie(periode: str | None, defaut: str, debut: date | None, fin: date | None) -> str:
    """Période explicite, sinon PERSONNALISEE si des dates sont données, sinon le paramètre periode_defaut."""
    if periode is not None:
        return periode
    return "PERSONNALISEE" if debut is not None or fin is not None else defaut


def bornes(periode: str, aujourd_hui: date, debut: date | None = None, fin: date | None = None) -> tuple[date, date]:
    if periode not in PERIODES:
        raise validation("Période inconnue.", "periode", valeurs_admises=list(PERIODES))
    if periode != "PERSONNALISEE" and (debut is not None or fin is not None):
        raise validation("debut et fin ne s'utilisent qu'avec la période PERSONNALISEE.", "periode")
    if periode == "MOIS_COURANT":
        return aujourd_hui.replace(day=1), _fin_du_mois(aujourd_hui)
    if periode == "MOIS_PRECEDENT":
        fin_precedent = aujourd_hui.replace(day=1) - timedelta(days=1)
        return fin_precedent.replace(day=1), fin_precedent
    if periode == "SEMAINE":
        lundi = aujourd_hui - timedelta(days=aujourd_hui.weekday())
        return lundi, lundi + timedelta(days=6)
    if periode == "ANNEE":
        return date(aujourd_hui.year, 1, 1), date(aujourd_hui.year, 12, 31)
    if debut is None or fin is None:
        raise validation("La période personnalisée exige debut et fin.", "debut" if debut is None else "fin")
    if debut > fin:
        raise validation("La date de début doit précéder la date de fin.", "debut")
    return debut, fin
