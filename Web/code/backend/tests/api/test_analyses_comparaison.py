"""ANA-03 : comparaison de deux périodes (UC-054 ; EF-AN-006 à EF-AN-010 ; CA-AN-02, CA-AN-03)."""
from __future__ import annotations

from fastapi.testclient import TestClient

from tests.api.aides_analyses import (
    categories, creer_budget_categorie, creer_compte, creer_prevision, depenser,
)

URL = "/api/v1/analyses/comparaison"
NOVEMBRE = {"debut_a": "2026-11-01", "fin_a": "2026-11-30"}
DECEMBRE = {"debut_b": "2026-12-01", "fin_b": "2026-12-31"}


def _par_nom(lignes: list[dict]) -> dict[str, dict]:
    return {ligne["libelle"]: ligne for ligne in lignes}


def test_ca_an_02_variations_classement_et_plus_forte_hausse(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    alimentation, transport = categories(connecte)[:2]
    depenser(connecte, compte["id"], alimentation["id"], "100.00", date="2026-11-10T12:00:00Z")
    depenser(connecte, compte["id"], transport["id"], "50.00", date="2026-11-11T12:00:00Z")
    depenser(connecte, compte["id"], alimentation["id"], "150.00", date="2026-12-10T12:00:00Z")
    depenser(connecte, compte["id"], transport["id"], "40.00", date="2026-12-11T12:00:00Z")

    r = connecte.get(URL, params={**NOVEMBRE, **DECEMBRE})
    assert r.status_code == 200, r.text
    corps = r.json()
    assert corps["groupe"] == "CATEGORIE"
    assert corps["total_a"] == {"montant": "150.00", "devise": "USD"}
    assert corps["total_b"] == {"montant": "190.00", "devise": "USD"}
    assert corps["variation"] == {"montant": "40.00", "devise": "USD"}
    assert corps["variation_pct"] == "26.67"
    assert corps["nombre_en_hausse"] == 1
    lignes = _par_nom(corps["lignes"])
    alim = lignes[alimentation["nom"]]
    assert alim["montant_a"] == {"montant": "100.00", "devise": "USD"}
    assert alim["montant_b"] == {"montant": "150.00", "devise": "USD"}
    assert alim["variation"] == {"montant": "50.00", "devise": "USD"}
    assert alim["variation_pct"] == "50.00"
    assert alim["classe"] == "HAUSSE"
    assert alim["classement"] == 1
    assert alim["plus_forte_hausse"] is True
    assert corps["plus_forte_hausse"]["libelle"] == alimentation["nom"]
    trans = lignes[transport["nom"]]
    assert trans["classe"] == "BAISSE"
    assert trans["variation_pct"] == "-20.00"
    assert any(c["code"] == "PLUS_FORTE_HAUSSE" for c in corps["constats"])


def test_groupe_absent_en_reference_pourcentage_null(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    alimentation, _transport, loisirs = categories(connecte)[:3]
    depenser(connecte, compte["id"], alimentation["id"], "10.00", date="2026-11-10T12:00:00Z")
    depenser(connecte, compte["id"], loisirs["id"], "30.00", date="2026-12-10T12:00:00Z")

    corps = connecte.get(URL, params={**NOVEMBRE, **DECEMBRE}).json()
    ligne = _par_nom(corps["lignes"])[loisirs["nom"]]
    assert ligne["montant_a"] == {"montant": "0.00", "devise": "USD"}
    assert ligne["variation"] == {"montant": "30.00", "devise": "USD"}
    assert ligne["variation_pct"] is None
    assert ligne["classe"] == "HAUSSE"


def test_groupe_nature(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    alimentation = categories(connecte)[0]
    depenser(connecte, compte["id"], alimentation["id"], "20.00", nature="NECESSAIRE")
    depenser(connecte, compte["id"], alimentation["id"], "5.00", nature="IMPULSIVE")

    corps = connecte.get(URL, params={**NOVEMBRE, **DECEMBRE, "groupe": "NATURE"}).json()
    lignes = _par_nom(corps["lignes"])
    assert lignes["IMPULSIVE"]["montant_a"] == {"montant": "0.00", "devise": "USD"}
    assert lignes["IMPULSIVE"]["montant_b"] == {"montant": "5.00", "devise": "USD"}
    assert all(ligne["categorie_id"] is None for ligne in corps["lignes"])


def test_ca_an_03_ventilation_reelles_planifiees_non_planifiees_previsionnelles(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    alimentation, transport, logement = categories(connecte)[0], categories(connecte)[1], categories(connecte)[2]
    prevision = creer_prevision(connecte, logement["id"], "500.00")
    creer_budget_categorie(connecte, alimentation["id"], "200.00")
    # Liée à la prévision : planifiée.
    depenser(connecte, compte["id"], logement["id"], "80.00", prevision_id=prevision["id"])
    # Catégorie budgétée : planifiée.
    depenser(connecte, compte["id"], alimentation["id"], "60.00")
    # Ni prévision ni budget : non planifiée.
    depenser(connecte, compte["id"], transport["id"], "25.00")

    corps = connecte.get(URL, params={**NOVEMBRE, **DECEMBRE}).json()
    ventilation = corps["ventilation"]
    assert ventilation["depenses_reelles"] == {"montant": "165.00", "devise": "USD"}
    assert ventilation["depenses_planifiees"] == {"montant": "140.00", "devise": "USD"}
    assert ventilation["depenses_non_planifiees"] == {"montant": "25.00", "devise": "USD"}
    # Restant à payer : 500,00 moins la dépense liée de 80,00 déjà imputée.
    assert ventilation["depenses_previsionnelles"] == {"montant": "420.00", "devise": "USD"}
    assert ventilation["indicateur_non_planifiees_calcule"] is True
    assert any(c["code"] == "DEPENSES_NON_PLANIFIEES" for c in corps["constats"])


def test_ventilation_sans_budget_ni_prevision_non_calculee(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    transport = categories(connecte)[1]
    depenser(connecte, compte["id"], transport["id"], "25.00")

    corps = connecte.get(URL, params={**NOVEMBRE, **DECEMBRE}).json()
    ventilation = corps["ventilation"]
    assert ventilation["depenses_reelles"] == {"montant": "25.00", "devise": "USD"}
    assert ventilation["depenses_planifiees"] == {"montant": "0.00", "devise": "USD"}
    assert ventilation["depenses_non_planifiees"] is None
    assert ventilation["depenses_previsionnelles"] == {"montant": "0.00", "devise": "USD"}
    assert ventilation["indicateur_non_planifiees_calcule"] is False


def test_depassement_recurrent_sur_les_deux_periodes(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    alimentation = categories(connecte)[0]
    creer_budget_categorie(
        connecte, alimentation["id"], "120.00",
        debut="2026-11-01", fin="2026-12-31", libelle="Alimentation bimestrielle",
    )
    depenser(connecte, compte["id"], alimentation["id"], "130.00", date="2026-11-10T12:00:00Z")
    depenser(connecte, compte["id"], alimentation["id"], "150.00", date="2026-12-10T12:00:00Z")

    corps = connecte.get(URL, params={**NOVEMBRE, **DECEMBRE}).json()
    assert len(corps["depassements"]) == 1
    depassement = corps["depassements"][0]
    assert depassement["categorie"] == alimentation["nom"]
    assert depassement["limite"] == {"montant": "120.00", "devise": "USD"}
    assert depassement["depense"] == {"montant": "150.00", "devise": "USD"}
    assert depassement["depassement"] == {"montant": "30.00", "devise": "USD"}
    assert depassement["recurrent"] is True
    ligne = _par_nom(corps["lignes"])[alimentation["nom"]]
    assert ligne["depassement"]["recurrent"] is True
    assert any(c["code"] == "DEPASSEMENT_BUDGET" for c in corps["constats"])


def test_comparaison_dates_invalides(connecte: TestClient) -> None:
    r = connecte.get(URL, params={"debut_a": "2026-12-31", "fin_a": "2026-12-01",
                                   "debut_b": "2026-12-01", "fin_b": "2026-12-31"})
    assert r.status_code == 422 and r.json()["code"] == "VALIDATION"


def test_comparaison_exige_session(client: TestClient) -> None:
    assert client.get(URL, params={**NOVEMBRE, **DECEMBRE}).status_code == 401
