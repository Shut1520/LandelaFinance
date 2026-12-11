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


def test_synthese_separe_epargne_de_la_periode_et_soldes_actuels(connecte: TestClient) -> None:
    disponible = creer_compte(connecte, "Disponible")
    coffre = connecte.post("/api/v1/comptes", json={
        "nom": "Coffre",
        "type_compte": "EPARGNE",
        "devises": [{"devise": "USD", "solde_initial": "30.00"}],
    }).json()
    objectif = connecte.post("/api/v1/objectifs-epargne", json={
        "nom": "Réserve",
        "cible": "100.00",
        "devise": "USD",
        "compte_epargne_id": coffre["id"],
    }).json()
    contribution = connecte.post(
        f"/api/v1/objectifs-epargne/{objectif['id']}/contributions",
        json={
            "compte_source_id": disponible["id"],
            "montant": "20.00",
            "devise": "USD",
            "date_operation": "2026-12-03T12:00:00Z",
        },
    )
    assert contribution.status_code == 201, contribution.text

    synthese = connecte.get("/api/v1/tableau-de-bord", params={
        "periode": "PERSONNALISEE", "debut": "2026-12-01", "fin": "2026-12-31",
    })
    assert synthese.status_code == 200, synthese.text
    corps = synthese.json()
    assert corps["epargne"] == {"montant": "20.00", "devise": "USD"}
    assert corps["fonds_disponibles"] == [{"montant": "80.00", "devise": "USD"}]
    assert corps["soldes_epargne"] == [{"montant": "50.00", "devise": "USD"}]
    assert corps["patrimoine"]["par_devise"] == [{"montant": "130.00", "devise": "USD"}]
    assert corps["revenus"] == {"montant": "0.00", "devise": "USD"}
    assert corps["depenses_nettes"] == {"montant": "0.00", "devise": "USD"}


def test_periode_personnalisee_invalide(connecte: TestClient) -> None:
    r = connecte.get("/api/v1/tableau-de-bord", params={
        "periode": "PERSONNALISEE", "debut": "2026-12-31", "fin": "2026-12-01",
    })
    assert r.status_code == 422
    assert r.json()["code"] == "VALIDATION"


def test_totaux_convertis_indisponibles_sans_taux(connecte: TestClient) -> None:
    compte = connecte.post("/api/v1/comptes", json={
        "nom": "Multi-devises",
        "type_compte": "ESPECES",
        "devises": [
            {"devise": "USD", "solde_initial": "100.00"},
            {"devise": "CDF", "solde_initial": "1000"},
        ],
    }).json()
    salaire = connecte.get("/api/v1/categories", params={"sens": "REVENU"}).json()[0]
    alimentation = connecte.get("/api/v1/categories", params={"sens": "DEPENSE"}).json()[0]
    assert connecte.post("/api/v1/revenus", json={
        "compte_id": compte["id"], "montant": "20.00", "devise": "USD",
        "categorie_id": salaire["id"], "nature": "REGULIER",
        "date_operation": "2026-12-01T12:00:00Z",
    }).status_code == 201
    assert connecte.post("/api/v1/depenses", json={
        "compte_id": compte["id"], "montant": "100", "devise": "CDF",
        "categorie_id": alimentation["id"], "nature": "NECESSAIRE",
        "date_operation": "2026-12-02T12:00:00Z",
    }).status_code == 201
    disponible_cdf = connecte.post("/api/v1/comptes", json={
        "nom": "Caisse CDF",
        "type_compte": "ESPECES",
        "devises": [{"devise": "CDF", "solde_initial": "5000"}],
    }).json()
    coffre_cdf = connecte.post("/api/v1/comptes", json={
        "nom": "Épargne CDF",
        "type_compte": "EPARGNE",
        "devises": [{"devise": "CDF", "solde_initial": "0"}],
    }).json()
    objectif = connecte.post("/api/v1/objectifs-epargne", json={
        "nom": "Réserve CDF", "cible": "1000", "devise": "CDF",
        "compte_epargne_id": coffre_cdf["id"],
    }).json()
    assert connecte.post(f"/api/v1/objectifs-epargne/{objectif['id']}/contributions", json={
        "compte_source_id": disponible_cdf["id"], "montant": "500", "devise": "CDF",
        "date_operation": "2026-12-03T12:00:00Z",
    }).status_code == 201

    params = {"periode": "PERSONNALISEE", "debut": "2026-12-01", "fin": "2026-12-31"}
    synthese = connecte.get("/api/v1/tableau-de-bord", params=params).json()
    assert synthese["patrimoine"]["total_reference"] is None
    assert synthese["revenus"] == {"montant": "20.00", "devise": "USD"}
    assert synthese["depenses_nettes"] is None
    assert synthese["solde_periode"] is None
    assert synthese["epargne"] is None

    repartition = connecte.get("/api/v1/tableau-de-bord/repartition", params=params).json()
    assert repartition["total"] is None
    assert repartition["lignes"][0]["montant"] == {"montant": "100", "devise": "CDF"}

    evolution = connecte.get("/api/v1/tableau-de-bord/evolution", params={**params, "pas": "JOUR"}).json()
    assert evolution["total"] is None
    # Les lignes portent aussi groupe/libelle/pourcentage (contrat 1.4.0), nulls hors ANA-01.
    assert [
        {cle: ligne[cle] for cle in ("periode", "revenus", "depenses", "montant")}
        for ligne in evolution["lignes"]
    ] == [
        {
            "periode": "2026-12-01",
            "revenus": {"montant": "20.00", "devise": "USD"},
            "depenses": {"montant": "0.00", "devise": "USD"},
            "montant": {"montant": "20.00", "devise": "USD"},
        },
        {"periode": "2026-12-02", "revenus": None, "depenses": None, "montant": None},
    ]


def test_tableau_exige_session(client: TestClient) -> None:
    assert client.get("/api/v1/tableau-de-bord").status_code == 401
