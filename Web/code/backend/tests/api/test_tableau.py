"""TDB-01 à TDB-03 : synthèse, répartition et évolution."""
from __future__ import annotations

from fastapi.testclient import TestClient


def creer_compte(c: TestClient, nom: str = "Portefeuille") -> dict:
    r = c.post("/api/v1/comptes", json={
        "nom": nom, "type_compte": "ESPECES",
        "devises": [{"devise": "USD", "solde_initial": "100.00"}],
    })
    assert r.status_code == 201, r.text
    return r.json()


def test_synthese_repartition_et_evolution(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    salaire = connecte.get("/api/v1/categories", params={"sens": "REVENU"}).json()[0]
    alimentation = connecte.get("/api/v1/categories", params={"sens": "DEPENSE"}).json()[0]

    revenu = connecte.post("/api/v1/revenus", json={
        "compte_id": compte["id"], "montant": "250.00", "devise": "USD",
        "categorie_id": salaire["id"], "nature": "REGULIER",
        "date_operation": "2026-12-01T12:00:00Z",
    })
    assert revenu.status_code == 201
    depense = connecte.post("/api/v1/depenses", json={
        "compte_id": compte["id"], "montant": "35.00", "devise": "USD",
        "categorie_id": alimentation["id"], "nature": "NECESSAIRE",
        "date_operation": "2026-12-02T12:00:00Z",
    })
    assert depense.status_code == 201

    synthese = connecte.get("/api/v1/tableau-de-bord", params={
        "periode": "PERSONNALISEE", "debut": "2026-12-01", "fin": "2026-12-31",
    })
    assert synthese.status_code == 200, synthese.text
    corps = synthese.json()
    assert corps["revenus"] == {"montant": "250.00", "devise": "USD"}
    assert corps["depenses_nettes"] == {"montant": "35.00", "devise": "USD"}
    assert corps["solde_periode"] == {"montant": "215.00", "devise": "USD"}
    assert corps["a_qualifier"] == 0

    repartition = connecte.get("/api/v1/tableau-de-bord/repartition", params={
        "periode": "PERSONNALISEE", "debut": "2026-12-01", "fin": "2026-12-31",
    })
    assert repartition.status_code == 200
    assert repartition.json()["total"] == {"montant": "35.00", "devise": "USD"}
    assert repartition.json()["lignes"][0]["categorie"] == "Alimentation"

    evolution = connecte.get("/api/v1/tableau-de-bord/evolution", params={
        "periode": "PERSONNALISEE", "debut": "2026-12-01", "fin": "2026-12-31", "pas": "JOUR",
    })
    assert evolution.status_code == 200
    assert len(evolution.json()["lignes"]) == 2
    assert evolution.json()["total"] == {"montant": "215.00", "devise": "USD"}


def test_periode_personnalisee_invalide(connecte: TestClient) -> None:
    r = connecte.get("/api/v1/tableau-de-bord", params={
        "periode": "PERSONNALISEE", "debut": "2026-12-31", "fin": "2026-12-01",
    })
    assert r.status_code == 422
    assert r.json()["code"] == "VALIDATION"


def test_tableau_exige_session(client: TestClient) -> None:
    assert client.get("/api/v1/tableau-de-bord").status_code == 401
