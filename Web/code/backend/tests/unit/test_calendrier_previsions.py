"""Calendrier des récurrences (EF-PV-009) : dates théoriques et jours non ouvrés."""
from __future__ import annotations

from datetime import date

from app.services.previsions import ajuster_jour_non_ouvre, dates_theoriques


def test_mensuelle_31_dernier_jour() -> None:
    dates = dates_theoriques("MENSUELLE", 31, "DERNIER_JOUR",
                             date(2026, 1, 31), date(2026, 1, 1), date(2026, 4, 30))
    assert dates == [date(2026, 1, 31), date(2026, 2, 28), date(2026, 3, 31), date(2026, 4, 30)]


def test_mensuelle_31_dernier_jour_annee_bissextile() -> None:
    dates = dates_theoriques("MENSUELLE", 30, "DERNIER_JOUR",
                             date(2024, 1, 30), date(2024, 2, 1), date(2024, 2, 29))
    assert dates == [date(2024, 2, 29)]


def test_mensuelle_31_omission() -> None:
    dates = dates_theoriques("MENSUELLE", 31, "OMISSION",
                             date(2026, 1, 31), date(2026, 1, 1), date(2026, 4, 30))
    assert dates == [date(2026, 1, 31), date(2026, 3, 31)]


def test_annuelle_29_fevrier() -> None:
    dernier = dates_theoriques("ANNUELLE", None, "DERNIER_JOUR",
                               date(2024, 2, 29), date(2024, 1, 1), date(2026, 12, 31))
    assert dernier == [date(2024, 2, 29), date(2025, 2, 28), date(2026, 2, 28)]
    omission = dates_theoriques("ANNUELLE", None, "OMISSION",
                                date(2024, 2, 29), date(2024, 1, 1), date(2026, 12, 31))
    assert omission == [date(2024, 2, 29)]


def test_hebdomadaire_ancree_sur_le_debut() -> None:
    dates = dates_theoriques("HEBDOMADAIRE", None, None,
                             date(2026, 1, 5), date(2026, 1, 12), date(2026, 1, 31))
    assert dates == [date(2026, 1, 12), date(2026, 1, 19), date(2026, 1, 26)]


def test_fenetre_avant_le_debut_ou_inversee_vide() -> None:
    assert dates_theoriques("MENSUELLE", 15, "DERNIER_JOUR",
                            date(2026, 6, 15), date(2026, 1, 1), date(2026, 3, 31)) == []
    assert dates_theoriques("HEBDOMADAIRE", None, None,
                            date(2026, 1, 5), date(2026, 2, 1), date(2026, 1, 1)) == []


def test_jour_non_ouvre_avant_apres_aucune() -> None:
    samedi = date(2026, 1, 3)
    assert samedi.isoweekday() == 6
    assert ajuster_jour_non_ouvre(samedi, "AUCUNE", {6, 7}) == samedi
    assert ajuster_jour_non_ouvre(samedi, "AVANT", {6, 7}) == date(2026, 1, 2)
    assert ajuster_jour_non_ouvre(samedi, "APRES", {6, 7}) == date(2026, 1, 5)
    # Un jour ouvré n'est jamais déplacé.
    assert ajuster_jour_non_ouvre(date(2026, 1, 5), "APRES", {6, 7}) == date(2026, 1, 5)
