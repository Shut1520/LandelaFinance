"""ANA-01 : analyse des dépenses (UC-052 ; EF-AN-001 à EF-AN-003)."""
from __future__ import annotations

from fastapi.testclient import TestClient

URL = "/api/v1/analyses/depenses"
PERIODE = {"periode": "PERSONNALISEE", "debut": "2026-12-01", "fin": "2026-12-31"}


def creer_compte(c: TestClient, nom: str = "Portefeuille", devise: str = "USD", solde: str = "1000.00") -> dict:
    r = c.post("/api/v1/comptes", json={
        "nom": nom, "type_compte": "ESPECES",
        "devises": [{"devise": devise, "solde_initial": solde}],
    })
    assert r.status_code == 201, r.text
    return r.json()


def categories_depense(c: TestClient) -> list[dict]:
    r = c.get("/api/v1/categories", params={"sens": "DEPENSE"})
    assert r.status_code == 200, r.text
    return r.json()


def depenser(
    c: TestClient, compte_id: int, categorie_id: int, montant: str,
    nature: str = "NECESSAIRE", date: str = "2026-12-02T12:00:00Z", devise: str = "USD",
) -> dict:
    r = c.post("/api/v1/depenses", json={
        "compte_id": compte_id, "montant": montant, "devise": devise,
        "categorie_id": categorie_id, "nature": nature, "date_operation": date,
    })
    assert r.status_code == 201, r.text
    return r.json()


def test_analyse_par_categorie_classee_par_montant(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    alimentation, transport = categories_depense(connecte)[:2]
    depenser(connecte, compte["id"], alimentation["id"], "35.00", "NECESSAIRE", "2026-12-02T12:00:00Z")
    depenser(connecte, compte["id"], alimentation["id"], "10.00", "EVITABLE", "2026-12-04T12:00:00Z")
    depenser(connecte, compte["id"], transport["id"], "15.00", "UTILE", "2026-12-03T12:00:00Z")

    r = connecte.get(URL, params=PERIODE)
    assert r.status_code == 200, r.text
    corps = r.json()
    assert corps["periode"] == {"periode": "PERSONNALISEE", "debut": "2026-12-01", "fin": "2026-12-31"}
    assert corps["total"] == {"montant": "60.00", "devise": "USD"}
    assert [ligne["categorie"] for ligne in corps["lignes"]] == [alimentation["nom"], transport["nom"]]
    premiere = corps["lignes"][0]
    assert premiere["categorie_id"] == alimentation["id"]
    assert premiere["depenses"] == {"montant": "45.00", "devise": "USD"}
    assert premiere["montant"] == premiere["depenses"]
    assert premiere["revenus"] is None
    assert premiere["periode"] is None
    assert corps["lignes"][1]["depenses"] == {"montant": "15.00", "devise": "USD"}


def test_analyse_par_nature(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    alimentation = categories_depense(connecte)[0]
    depenser(connecte, compte["id"], alimentation["id"], "35.00", "NECESSAIRE")
    depenser(connecte, compte["id"], alimentation["id"], "15.00", "UTILE")
    depenser(connecte, compte["id"], alimentation["id"], "10.00", "IMPULSIVE")

    r = connecte.get(URL, params={**PERIODE, "groupe": "NATURE"})
    assert r.status_code == 200, r.text
    corps = r.json()
    assert corps["total"] == {"montant": "60.00", "devise": "USD"}
    assert [ligne["categorie"] for ligne in corps["lignes"]] == ["NECESSAIRE", "UTILE", "IMPULSIVE"]
    assert all(ligne["categorie_id"] is None and ligne["periode"] is None for ligne in corps["lignes"])
    assert corps["lignes"][0]["depenses"] == {"montant": "35.00", "devise": "USD"}


def test_analyse_par_compte(connecte: TestClient) -> None:
    portefeuille = creer_compte(connecte, "Portefeuille")
    caisse = creer_compte(connecte, "Caisse", solde="200.00")
    alimentation = categories_depense(connecte)[0]
    depenser(connecte, portefeuille["id"], alimentation["id"], "40.00")
    depenser(connecte, caisse["id"], alimentation["id"], "20.00")

    r = connecte.get(URL, params={**PERIODE, "groupe": "COMPTE"})
    assert r.status_code == 200, r.text
    corps = r.json()
    assert corps["total"] == {"montant": "60.00", "devise": "USD"}
    assert {ligne["categorie"]: ligne["depenses"] for ligne in corps["lignes"]} == {
        "Portefeuille": {"montant": "40.00", "devise": "USD"},
        "Caisse": {"montant": "20.00", "devise": "USD"},
    }
    assert [ligne["categorie"] for ligne in corps["lignes"]] == ["Portefeuille", "Caisse"]


def test_analyse_par_mois(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    alimentation = categories_depense(connecte)[0]
    depenser(connecte, compte["id"], alimentation["id"], "20.00", date="2026-11-10T12:00:00Z")
    depenser(connecte, compte["id"], alimentation["id"], "60.00", date="2026-12-10T12:00:00Z")

    r = connecte.get(URL, params={
        "periode": "PERSONNALISEE", "debut": "2026-11-01", "fin": "2026-12-31", "groupe": "MOIS",
    })
    assert r.status_code == 200, r.text
    corps = r.json()
    assert corps["total"] == {"montant": "80.00", "devise": "USD"}
    assert [ligne["periode"] for ligne in corps["lignes"]] == ["2026-12", "2026-11"]
    assert [ligne["depenses"]["montant"] for ligne in corps["lignes"]] == ["60.00", "20.00"]
    assert all(ligne["categorie"] is None and ligne["categorie_id"] is None for ligne in corps["lignes"])


def test_analyse_convertit_dans_la_devise_de_reference(connecte: TestClient) -> None:
    compte = creer_compte(connecte, "Caisse CDF", devise="CDF", solde="10000")
    alimentation = categories_depense(connecte)[0]
    depenser(connecte, compte["id"], alimentation["id"], "2800", devise="CDF")
    assert connecte.post("/api/v1/taux-change", json={"taux": "2800"}).status_code == 201

    r = connecte.get(URL, params=PERIODE)
    assert r.status_code == 200, r.text
    corps = r.json()
    assert corps["total"] == {"montant": "1.00", "devise": "USD"}
    assert corps["lignes"][0]["depenses"] == {"montant": "1.00", "devise": "USD"}


def test_analyse_sans_taux_renvoie_null_pas_zero(connecte: TestClient) -> None:
    compte = creer_compte(connecte, "Caisse CDF", devise="CDF", solde="10000")
    alimentation = categories_depense(connecte)[0]
    depenser(connecte, compte["id"], alimentation["id"], "2800", devise="CDF")

    r = connecte.get(URL, params=PERIODE)
    assert r.status_code == 200, r.text
    corps = r.json()
    assert corps["total"] is None
    assert corps["lignes"][0]["categorie"] == alimentation["nom"]
    assert corps["lignes"][0]["depenses"] is None


def test_analyse_nette_par_defaut(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    alimentation = categories_depense(connecte)[0]
    depenser(connecte, compte["id"], alimentation["id"], "35.00")

    defaut = connecte.get(URL, params={**PERIODE, "groupe": "NATURE"}).json()
    brut = connecte.get(URL, params={**PERIODE, "groupe": "NATURE", "net": "false"}).json()
    assert defaut == brut
    assert defaut["total"] == {"montant": "35.00", "devise": "USD"}


def test_analyse_exige_session(client: TestClient) -> None:
    assert client.get(URL).status_code == 401


def test_analyse_periode_invalide(connecte: TestClient) -> None:
    r = connecte.get(URL, params={"periode": "PERSONNALISEE", "debut": "2026-12-31", "fin": "2026-12-01"})
    assert r.status_code == 422
    assert r.json()["code"] == "VALIDATION"
