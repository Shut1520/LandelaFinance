"""ALE-01 à ALE-03 : seuils, dépassements, historique et résolution."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.testclient import TestClient


def test_evaluation_cree_historiquement_alerte_budget(connecte: TestClient, app: FastAPI) -> None:
    app.state.horloge = lambda: datetime(2026, 12, 8, tzinfo=timezone.utc)
    compte = connecte.post("/api/v1/comptes", json={
        "nom": "Caisse", "type_compte": "ESPECES",
        "devises": [{"devise": "USD", "solde_initial": "1000.00"}],
    }).json()
    categorie = connecte.get("/api/v1/categories", params={"sens": "DEPENSE"}).json()[0]
    budget = connecte.post("/api/v1/budgets", json={
        "libelle": "Budget décembre",
        "portee": "GLOBAL",
        "devise": "USD",
        "periode_debut": "2026-12-01",
        "periode_fin": "2026-12-31",
        "seuil_alerte_pct": 80,
        "montant_global": "100.00",
    }).json()

    depense = connecte.post("/api/v1/depenses", json={
        "compte_id": compte["id"], "montant": "85.00", "devise": "USD",
        "categorie_id": categorie["id"], "nature": "NECESSAIRE",
        "date_operation": "2026-12-08T12:00:00Z",
    })
    assert depense.status_code == 201, depense.text

    evaluation = connecte.post("/api/v1/alertes/evaluation")
    assert evaluation.status_code == 200, evaluation.text
    alertes = evaluation.json()
    assert len(alertes) == 1
    alerte = alertes[0]
    assert alerte["type_alerte"] == "BUDGET_SEUIL"
    assert alerte["budget_id"] == budget["id"]
    assert alerte["niveau"] == "ATTENTION"

    evolution = connecte.get(f"/api/v1/alertes/{alerte['id']}/evolution")
    assert evolution.status_code == 200
    assert evolution.json()[0]["nouveau_niveau"] == "ATTENTION"

    lister = connecte.get("/api/v1/alertes", params={"statut": "ACTIVE"})
    assert lister.status_code == 200
    assert lister.json()["elements"][0]["id"] == alerte["id"]


def test_depassement_resolu_apres_modification(connecte: TestClient, app: FastAPI) -> None:
    app.state.horloge = lambda: datetime(2026, 12, 8, tzinfo=timezone.utc)
    compte = connecte.post("/api/v1/comptes", json={
        "nom": "Caisse", "type_compte": "ESPECES",
        "devises": [{"devise": "USD", "solde_initial": "1000.00"}],
    }).json()
    categorie = connecte.get("/api/v1/categories", params={"sens": "DEPENSE"}).json()[0]
    budget = connecte.post("/api/v1/budgets", json={
        "libelle": "Budget court",
        "portee": "GLOBAL",
        "devise": "USD",
        "periode_debut": "2026-12-01",
        "periode_fin": "2026-12-31",
        "seuil_alerte_pct": 50,
        "montant_global": "50.00",
    }).json()
    depense = connecte.post("/api/v1/depenses", json={
        "compte_id": compte["id"], "montant": "60.00", "devise": "USD",
        "categorie_id": categorie["id"], "nature": "NECESSAIRE",
        "date_operation": "2026-12-08T12:00:00Z",
    })
    assert depense.status_code == 201

    premier = connecte.post("/api/v1/alertes/evaluation").json()
    depassement = next(a for a in premier if a["type_alerte"] == "BUDGET_DEPASSE")
    assert depassement["niveau"] == "CRITIQUE"

    modification = connecte.post(
        f"/api/v1/budgets/{budget['id']}/versions",
        json={"montant_global": "100.00", "motif": "Augmentation de sécurité"},
    )
    assert modification.status_code == 201

    # La dépense de 60 USD n'est plus supérieure à la limite portée à 100 USD.
    active = connecte.post("/api/v1/alertes/evaluation").json()
    assert all(a["type_alerte"] != "BUDGET_DEPASSE" for a in active)

    historiques = connecte.get(f"/api/v1/alertes/{depassement['id']}/evolution")
    assert historiques.status_code == 200
