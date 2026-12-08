"""EPA-01 à EPA-08 : objectifs, transferts et synthèse de l’épargne."""
from __future__ import annotations

import sqlite3
from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.testclient import TestClient


def compte(client: TestClient, nom: str, solde: str, type_compte: str = "ESPECES") -> dict:
    resultat = client.post("/api/v1/comptes", json={
        "nom": nom,
        "type_compte": type_compte,
        "devises": [{"devise": "USD", "solde_initial": solde}],
    })
    assert resultat.status_code == 201, resultat.text
    return resultat.json()


def objectif(
    client: TestClient,
    compte_id: int,
    cible: str = "100.00",
    date_limite: str | None = None,
) -> dict:
    corps = {
        "nom": "Voyage",
        "cible": cible,
        "devise": "USD",
        "compte_epargne_id": compte_id,
    }
    if date_limite is not None:
        corps["date_limite"] = date_limite
    resultat = client.post("/api/v1/objectifs-epargne", json=corps)
    assert resultat.status_code == 201, resultat.text
    return resultat.json()


def test_contribution_retrait_et_synthese_sont_des_transferts(connecte: TestClient) -> None:
    disponible = compte(connecte, "Disponible", "200.00")
    coffre = compte(connecte, "Coffre", "0.00")
    but = objectif(connecte, coffre["id"], "100.00")

    contribution = connecte.post(
        f"/api/v1/objectifs-epargne/{but['id']}/contributions",
        headers={"Idempotency-Key": "contribution-unique"},
        json={"compte_source_id": disponible["id"], "montant": "110.00", "devise": "USD"},
    )
    assert contribution.status_code == 201, contribution.text
    reprise = connecte.post(
        f"/api/v1/objectifs-epargne/{but['id']}/contributions",
        headers={"Idempotency-Key": "contribution-unique"},
        json={"compte_source_id": disponible["id"], "montant": "110.00", "devise": "USD"},
    )
    assert reprise.status_code == 201 and reprise.json() == contribution.json()
    assert contribution.json()["operation"]["type_operation"] == "TRANSFERT"

    suivi = connecte.get(f"/api/v1/objectifs-epargne/{but['id']}").json()
    assert suivi["statut"] == "ATTEINT"
    assert suivi["epargne"] == {"montant": "110.00", "devise": "USD"}
    assert suivi["historique"][0]["sens"] == "CONTRIBUTION"

    synthese = connecte.get("/api/v1/epargne/synthese").json()
    assert synthese["fonds_disponibles"] == [{"montant": "90.00", "devise": "USD"}]
    assert synthese["par_devise"] == [{"montant": "110.00", "devise": "USD"}]
    assert synthese["par_objectif"][0]["objectif_id"] == but["id"]
    assert synthese["epargne_libre"] == [{"montant": "0.00", "devise": "USD"}]

    retrait = connecte.post(
        f"/api/v1/objectifs-epargne/{but['id']}/retraits",
        json={"compte_destination_id": disponible["id"], "montant": "20.00", "devise": "USD"},
    )
    assert retrait.status_code == 201, retrait.text
    assert retrait.json()["operation"]["type_operation"] == "TRANSFERT"
    suivi = connecte.get(f"/api/v1/objectifs-epargne/{but['id']}").json()
    assert suivi["statut"] == "EN_COURS"
    assert [operation["sens"] for operation in suivi["historique"]] == ["RETRAIT", "CONTRIBUTION"]


def test_projection_utilise_le_net_depuis_creation_de_l_objectif(
    connecte: TestClient, app: FastAPI,
) -> None:
    app.state.horloge = lambda: datetime(2025, 3, 15, tzinfo=timezone.utc)
    disponible = compte(connecte, "Disponible", "100.00")
    coffre = compte(connecte, "Coffre", "50.00", "EPARGNE")
    but = objectif(connecte, coffre["id"], "150.00", "2025-06-01")

    with sqlite3.connect(app.state.db.db_path) as connexion:
        connexion.execute(
            "UPDATE objectif_epargne SET cree_le=? WHERE id=?",
            ("2025-01-01T00:00:00Z", but["id"]),
        )

    contribution = connecte.post(
        f"/api/v1/objectifs-epargne/{but['id']}/contributions",
        json={"compte_source_id": disponible["id"], "montant": "20.00", "devise": "USD"},
    )
    assert contribution.status_code == 201, contribution.text

    suivi = connecte.get(f"/api/v1/objectifs-epargne/{but['id']}").json()
    assert suivi["epargne"] == {"montant": "70.00", "devise": "USD"}
    assert suivi["projection"]["montant_mensuel_requis"] == {
        "montant": "40.00", "devise": "USD",
    }
    assert suivi["projection"]["date_atteinte_estimee"] == "2025-11-15"


def test_un_objectif_abandonne_n_accepte_plus_de_contribution(connecte: TestClient) -> None:
    disponible = compte(connecte, "Disponible", "10.00")
    coffre = compte(connecte, "Coffre", "0.00", "EPARGNE")
    but = objectif(connecte, coffre["id"])
    abandon = connecte.post(
        f"/api/v1/objectifs-epargne/{but['id']}/abandon", json={"motif": "Projet reporté"},
    )
    assert abandon.status_code == 200 and abandon.json()["statut"] == "ABANDONNE"

    contribution = connecte.post(
        f"/api/v1/objectifs-epargne/{but['id']}/contributions",
        json={"compte_source_id": disponible["id"], "montant": "5.00", "devise": "USD"},
    )
    assert contribution.status_code == 409
    assert contribution.json()["code"] == "ETAT_INVALIDE"
