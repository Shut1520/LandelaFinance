from __future__ import annotations

from decimal import ROUND_HALF_UP, Decimal

import pytest

from app.core.errors import ErreurMetier
from app.core.money import (
    DevisesDifferentes, Money, convertir, ecrire_montant, ecrire_taux, lire_montant, lire_taux,
)


def reference(montant, dec_src, dec_cible, src_est_base, taux_x10000):
    """Fonction de référence des tests du schéma (tests_schema.py)."""
    taux = Decimal(taux_x10000) / Decimal(10000)
    v = Decimal(montant) / (Decimal(10) ** dec_src)
    v = v * taux if src_est_base else v / taux
    v = v * (Decimal(10) ** dec_cible)
    return int(v.quantize(Decimal(1), rounding=ROUND_HALF_UP))


@pytest.mark.parametrize("texte, decimales, attendu", [
    ("12.50", 2, 1250), ("12.5", 2, 1250), ("12", 2, 1200), ("0.01", 2, 1), ("35000", 0, 35000), (" 7.00 ", 2, 700),
])
def test_lire_montant(texte, decimales, attendu) -> None:
    assert lire_montant(texte, decimales) == attendu


@pytest.mark.parametrize("texte, decimales", [
    ("12.505", 2), ("1.5", 0), ("-3", 2), ("0", 2), ("0.00", 2), ("12,50", 2), ("abc", 2), ("", 2), ("1e3", 2), (".5", 2),
])
def test_lire_montant_refuse_sans_arrondir(texte, decimales) -> None:
    with pytest.raises(ErreurMetier) as e:
        lire_montant(texte, decimales)
    assert e.value.code == "VALIDATION"


def test_lire_montant_refuse_un_nombre_json() -> None:
    with pytest.raises(ErreurMetier):
        lire_montant(12.5, 2)  # type: ignore[arg-type]


@pytest.mark.parametrize("mineur, decimales, attendu", [
    (1250, 2, "12.50"), (5, 2, "0.05"), (0, 2, "0.00"), (-1250, 2, "-12.50"), (35000, 0, "35000"), (-7, 0, "-7"),
])
def test_ecrire_montant(mineur, decimales, attendu) -> None:
    assert ecrire_montant(mineur, decimales) == attendu


def test_taux_aller_retour() -> None:
    assert lire_taux("2800") == 28_000_000
    assert lire_taux("2750.5") == 27_505_000
    assert ecrire_taux(28_000_000) == "2800.0000"
    with pytest.raises(ErreurMetier):
        lire_taux("0")
    with pytest.raises(ErreurMetier):
        lire_taux("1.00001")


@pytest.mark.parametrize("montant, dec_src, dec_cible, src_est_base, taux", [
    (10000, 2, 0, True, 20_000_000),      # 100 USD -> 200 000 CDF
    (40000, 0, 2, False, 20_000_000),     # 40 000 CDF -> 20 USD
    (1, 0, 2, False, 28_005_000),         # 1 CDF -> arrondi
    (12345, 0, 2, False, 27_505_000),
    (999, 2, 0, True, 27_505_000),
    (5, 0, 2, False, 10_000_000),
    (15, 0, 2, False, 10_000_000),
    (50, 0, 2, False, 10_000_000),
])
def test_convertir_suit_la_reference(montant, dec_src, dec_cible, src_est_base, taux) -> None:
    assert convertir(montant, dec_src, dec_cible, src_est_base, taux) == reference(montant, dec_src, dec_cible, src_est_base, taux)


@pytest.mark.parametrize("montant_cdf, attendu_cents", [
    (4, 0),   # 4 CDF à 1 000 CDF/USD = 0,4 cent -> 0
    (5, 1),   # 0,5 cent exactement -> demi supérieur -> 1
    (6, 1),
    (14, 1),  # 1,4 cent -> 1
    (15, 2),  # 1,5 cent -> 2
])
def test_convertir_valeurs_attendues(montant_cdf: int, attendu_cents: int) -> None:
    assert convertir(montant_cdf, 0, 2, False, 10_000_000) == attendu_cents


def test_exemple_du_mld_100_usd_en_cdf() -> None:
    assert convertir(10000, 2, 0, True, 20_000_000) == 200_000  # 100,00 USD à 2 000 = 200 000 CDF


@pytest.mark.parametrize("texte", ["9" * 5000, "99999999999999999999", "١٢.٥٠"])
def test_montant_trop_grand_ou_non_ascii_refuse(texte: str) -> None:
    with pytest.raises(ErreurMetier):
        lire_montant(texte, 2)


def test_convertir_balayage_reference() -> None:
    for montant in range(1, 3000, 7):
        for taux in (20_000_000, 27_505_000, 28_123_456, 9_999):
            for src_est_base, (ds, dc) in ((True, (2, 0)), (False, (0, 2))):
                assert convertir(montant, ds, dc, src_est_base, taux) == reference(montant, ds, dc, src_est_base, taux)


def test_money_immuable_et_meme_devise() -> None:
    a, b = Money(1000, "USD"), Money(250, "USD")
    assert a + b == Money(1250, "USD")
    assert a - b == Money(750, "USD")
    assert -a == Money(-1000, "USD")
    with pytest.raises(DevisesDifferentes):
        _ = a + Money(1000, "CDF")
    with pytest.raises(AttributeError):
        a.montant_mineur = 5  # type: ignore[misc]


def test_iso_utc_refuse_une_date_naive() -> None:
    from datetime import datetime

    from app.utils.temps import iso_utc
    with pytest.raises(ValueError):
        iso_utc(datetime(2026, 1, 1))
