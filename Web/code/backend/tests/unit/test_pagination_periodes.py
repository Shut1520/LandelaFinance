"""Pagination par curseur et bornes des périodes (spécification de l'API §2)."""
from __future__ import annotations

from datetime import date

import pytest

from app.core.errors import ErreurMetier
from app.core.pagination import decoder_curseur, encoder_curseur, page, verifier_limite
from app.core.periodes import bornes


def test_limite() -> None:
    assert verifier_limite(None) == 50 and verifier_limite(1) == 1 and verifier_limite(200) == 200
    for mauvaise in (0, 201, -3):
        with pytest.raises(ErreurMetier):
            verifier_limite(mauvaise)


def test_curseur_aller_retour() -> None:
    assert decoder_curseur(encoder_curseur(["2099-01-01", 1, 7]), (str, int, int)) == ["2099-01-01", 1, 7]
    assert decoder_curseur(None, (int,)) is None


@pytest.mark.parametrize("curseur", [
    "!!!", "x" * 600, encoder_curseur([1, 2]), encoder_curseur(["abc"]), encoder_curseur([True]),
    encoder_curseur([1.5]), "eyJhIjoxfQ",  # {"a":1}
])
def test_curseur_altere(curseur: str) -> None:
    with pytest.raises(ErreurMetier) as e:
        decoder_curseur(curseur, (int,))
    assert e.value.code == "VALIDATION" and e.value.details["champ"] == "curseur"


def test_page() -> None:
    assert page([1, 2], 2, lambda v: [v]) == ([1, 2], None)
    gardees, suivant = page([3, 2, 1], 2, lambda v: [v])
    assert gardees == [3, 2] and decoder_curseur(suivant, (int,)) == [2]


@pytest.mark.parametrize("periode, attendu", [
    ("MOIS_COURANT", (date(2024, 2, 1), date(2024, 2, 29))),
    ("MOIS_PRECEDENT", (date(2024, 1, 1), date(2024, 1, 31))),
    ("SEMAINE", (date(2024, 2, 12), date(2024, 2, 18))),
    ("ANNEE", (date(2024, 1, 1), date(2024, 12, 31))),
])
def test_bornes(periode: str, attendu: tuple) -> None:
    assert bornes(periode, date(2024, 2, 15)) == attendu  # jeudi d'une année bissextile


def test_mois_precedent_en_janvier_et_decembre() -> None:
    assert bornes("MOIS_PRECEDENT", date(2025, 1, 10)) == (date(2024, 12, 1), date(2024, 12, 31))
    assert bornes("MOIS_COURANT", date(2025, 12, 31)) == (date(2025, 12, 1), date(2025, 12, 31))


def test_personnalisee() -> None:
    assert bornes("PERSONNALISEE", date(2024, 1, 1), date(2023, 5, 1), date(2023, 5, 1)) == (date(2023, 5, 1),) * 2
    for debut, fin, champ in ((None, date(2024, 1, 1), "debut"), (date(2024, 1, 1), None, "fin"),
                              (date(2024, 2, 1), date(2024, 1, 1), "debut")):
        with pytest.raises(ErreurMetier) as e:
            bornes("PERSONNALISEE", date(2024, 1, 1), debut, fin)
        assert e.value.details["champ"] == champ


def test_bornes_refusees() -> None:
    with pytest.raises(ErreurMetier):
        bornes("JOUR", date(2024, 1, 1))
    with pytest.raises(ErreurMetier):
        bornes("ANNEE", date(2024, 1, 1), debut=date(2024, 1, 1))
