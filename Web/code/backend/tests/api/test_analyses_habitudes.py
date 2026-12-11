"""ANA-02 : petites dépenses et dépenses répétitives (UC-053 ; EF-AN-004, EF-AN-005 ; CA-AN-01)."""
from __future__ import annotations

from fastapi.testclient import TestClient

from tests.api.aides_analyses import categories, creer_compte, depenser

URL = "/api/v1/analyses/habitudes"
PERIODE = {"periode": "PERSONNALISEE", "debut": "2026-12-01", "fin": "2026-12-31"}


def test_ca_an_01_cumul_de_petites_depenses_signale(connecte: TestClient) -> None:
    # Tolérance doublon à 0 : le scénario répète des montants identiques rapprochés.
    assert connecte.put(
        "/api/v1/parametres/tolerance_doublon_jours", json={"valeur": "0"}).status_code == 200
    compte = creer_compte(connecte)
    alimentation = categories(connecte)[0]
    # 40 dépenses de 1,50 ou 2,00 USD : total 72,00 USD (scénario CA-AN-01).
    # Dates en jours alternés pour ne pas déclencher la détection de doublons.
    montants = ["2.00"] * 24 + ["1.50"] * 16
    for i, montant in enumerate(montants):
        depenser(
            connecte, compte["id"], alimentation["id"], montant,
            date=f"2026-12-{(i % 28) + 1:02d}T12:00:00Z",
        )
    depenser(connecte, compte["id"], alimentation["id"], "928.00")  # total période : 1000,00

    r = connecte.get(URL, params=PERIODE)
    assert r.status_code == 200, r.text
    corps = r.json()
    assert corps["seuil_utilise"] == {"montant": "5.00", "devise": "USD"}
    assert corps["nombre_petites_depenses"] == 40
    assert corps["total_petites_depenses"] == {"montant": "72.00", "devise": "USD"}
    assert corps["total_depenses"] == {"montant": "1000.00", "devise": "USD"}
    assert corps["cumul_significatif"] is True
    groupe = corps["petites_depenses"][0]
    assert groupe["categorie"] == alimentation["nom"]
    assert groupe["nombre"] == 40
    assert groupe["montant_total"] == {"montant": "72.00", "devise": "USD"}
    assert groupe["pourcentage_total"] == "7.20"
    assert groupe["significatif"] is True
    constats = [c for c in corps["constats"] if c["code"] == "PETITES_DEPENSES"]
    assert constats and "40 dépenses" in constats[0]["justification"]


def test_petites_depenses_non_significatives_sous_le_seuil(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    alimentation = categories(connecte)[0]
    depenser(connecte, compte["id"], alimentation["id"], "2.00")
    depenser(connecte, compte["id"], alimentation["id"], "998.00")

    corps = connecte.get(URL, params=PERIODE).json()
    assert corps["nombre_petites_depenses"] == 1
    assert corps["cumul_significatif"] is False
    assert corps["petites_depenses"][0]["significatif"] is False


def test_seuil_personnalise_et_parametre(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    alimentation = categories(connecte)[0]
    depenser(connecte, compte["id"], alimentation["id"], "7.50")

    corps = connecte.get(URL, params={**PERIODE, "seuil_petite_depense": "10.00"}).json()
    assert corps["seuil_utilise"] == {"montant": "10.00", "devise": "USD"}
    assert corps["nombre_petites_depenses"] == 1

    assert connecte.put("/api/v1/parametres/seuil_petite_depense", json={"valeur": "8.00"}).status_code == 200
    corps = connecte.get(URL, params=PERIODE).json()
    assert corps["seuil_utilise"] == {"montant": "8.00", "devise": "USD"}
    assert corps["nombre_petites_depenses"] == 1


def test_seuil_invalide_refuse(connecte: TestClient) -> None:
    for seuil in ("0", "-1", "abc"):
        r = connecte.get(URL, params={**PERIODE, "seuil_petite_depense": seuil})
        assert r.status_code == 422, (seuil, r.text)
        assert r.json()["code"] == "VALIDATION"


def test_depenses_repetitives_detectees(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    alimentation = categories(connecte)[0]
    depenser(connecte, compte["id"], alimentation["id"], "2.00", date="2026-12-02T12:00:00Z", description="Café du matin")
    depenser(connecte, compte["id"], alimentation["id"], "2.10", date="2026-12-09T12:00:00Z", description="cafe du matin")
    depenser(connecte, compte["id"], alimentation["id"], "1.90", date="2026-12-16T12:00:00Z", description="CAFÉ  DU MATIN !")
    depenser(connecte, compte["id"], alimentation["id"], "2.00", date="2026-12-23T12:00:00Z", description="Café du matin")

    corps = connecte.get(URL, params=PERIODE).json()
    assert len(corps["depenses_repetitives"]) == 1
    groupe = corps["depenses_repetitives"][0]
    assert groupe["description"] == "cafe du matin"
    assert groupe["categorie"] == alimentation["nom"]
    assert groupe["nombre"] == 4
    assert groupe["montant_total"] == {"montant": "8.00", "devise": "USD"}
    assert groupe["montant_moyen"] == {"montant": "2.00", "devise": "USD"}
    assert groupe["ecart_moyen_jours"] == "7.0"
    assert groupe["premiere_date"] == "2026-12-02"
    assert groupe["derniere_date"] == "2026-12-23"
    assert any(c["code"] == "DEPENSE_REPETITIVE" for c in corps["constats"])


def test_repetitives_ecartees_sous_les_seuils(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    alimentation = categories(connecte)[0]
    # Deux occurrences seulement : données insuffisantes.
    depenser(connecte, compte["id"], alimentation["id"], "2.00", date="2026-12-02T12:00:00Z", description="Thé")
    depenser(connecte, compte["id"], alimentation["id"], "2.00", date="2026-12-09T12:00:00Z", description="Thé")
    # Montant aberrant hors ±20 % de la médiane.
    depenser(connecte, compte["id"], alimentation["id"], "10.00", date="2026-12-03T12:00:00Z", description="Livre")
    depenser(connecte, compte["id"], alimentation["id"], "11.00", date="2026-12-10T12:00:00Z", description="Livre")
    depenser(connecte, compte["id"], alimentation["id"], "100.00", date="2026-12-17T12:00:00Z", description="Livre")
    # Sans description : jamais regroupées.
    for jour in ("2026-12-04", "2026-12-11", "2026-12-18"):
        depenser(connecte, compte["id"], alimentation["id"], "3.00", date=f"{jour}T12:00:00Z")

    corps = connecte.get(URL, params=PERIODE).json()
    assert corps["depenses_repetitives"] == []


def test_habitudes_sans_taux_compte_les_non_converties(connecte: TestClient) -> None:
    compte_cdf = creer_compte(connecte, "Caisse CDF", devise="CDF", solde="10000")
    alimentation = categories(connecte)[0]
    depenser(connecte, compte_cdf["id"], alimentation["id"], "100", devise="CDF")

    corps = connecte.get(URL, params=PERIODE).json()
    assert corps["non_converties"] == 1
    assert corps["total_depenses"] is None
    assert corps["cumul_significatif"] is None
    assert any(c["code"] == "CONVERSION_MANQUANTE" for c in corps["constats"])


def test_habitudes_exige_session(client: TestClient) -> None:
    assert client.get(URL).status_code == 401
