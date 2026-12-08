"""TIE-01 à TIE-03 et ENG-01 à ENG-08."""
from __future__ import annotations

from fastapi.testclient import TestClient


def compte(client: TestClient, nom: str, solde: str = "100.00") -> dict:
    r = client.post("/api/v1/comptes", json={
        "nom": nom, "type_compte": "ESPECES",
        "devises": [{"devise": "USD", "solde_initial": solde}],
    })
    assert r.status_code == 201, r.text
    return r.json()


def tiers(client: TestClient, nom: str = "Marie") -> dict:
    r = client.post("/api/v1/tiers", json={"nom": nom, "type_tiers": "PERSONNE"})
    assert r.status_code == 201, r.text
    return r.json()


def test_dette_pretee_et_remboursees_sans_revenu(connecte: TestClient) -> None:
    caisse = compte(connecte, "Caisse", "100.00")
    tier = tiers(connecte)
    engagement = connecte.post("/api/v1/dettes", json={
        "tiers_id": tier["id"], "montant": "50.00", "devise": "USD",
        "compte_id": caisse["id"], "date_engagement": "2026-12-01",
    })
    assert engagement.status_code == 201, engagement.text
    dette = engagement.json()
    assert dette["sens"] == "DETTE"
    assert dette["initial"]["montant"] == "50.00"
    assert dette["restant"]["montant"] == "50.00"

    remboursement = connecte.post(
        f"/api/v1/dettes/{dette['id']}/remboursements",
        json={"compte_id": caisse["id"], "montant": "20.00", "devise": "USD"},
    )
    assert remboursement.status_code == 201, remboursement.text
    assert remboursement.json()["operation"]["type_operation"] == "REMBOURSEMENT_ENGAGEMENT"

    dette = connecte.get(f"/api/v1/dettes/{dette['id']}").json()
    assert dette["restant"]["montant"] == "30.00"
    assert dette["statut"] == "EN_COURS"


def test_creance_soldee_lors_du_dernier_versement(connecte: TestClient) -> None:
    caisse = compte(connecte, "Caisse", "100.00")
    tier = tiers(connecte, "Jean")
    engagement = connecte.post("/api/v1/creances", json={
        "tiers_id": tier["id"], "montant": "40.00", "devise": "USD",
        "compte_id": caisse["id"], "date_engagement": "2026-12-01",
    })
    assert engagement.status_code == 201, engagement.text
    creance = engagement.json()
    assert creance["restant"]["montant"] == "40.00"

    premier = connecte.post(
        f"/api/v1/creances/{creance['id']}/remboursements",
        json={"compte_id": caisse["id"], "montant": "10.00", "devise": "USD"},
    )
    assert premier.status_code == 201, premier.text
    dernier = connecte.post(
        f"/api/v1/creances/{creance['id']}/remboursements",
        json={"compte_id": caisse["id"], "montant": "30.00", "devise": "USD"},
    )
    assert dernier.status_code == 201, dernier.text
    creance = connecte.get(f"/api/v1/creances/{creance['id']}").json()
    assert creance["restant"]["montant"] == "0.00"
    assert creance["statut"] == "SOLDE"


def test_fonds_insuffisants_et_excédent_refusé(connecte: TestClient) -> None:
    caisse = compte(connecte, "Caisse", "10.00")
    tier = tiers(connecte, "Paul")
    creance = connecte.post("/api/v1/creances", json={
        "tiers_id": tier["id"], "montant": "20.00", "devise": "USD",
        "compte_id": caisse["id"],
    })
    assert creance.status_code == 422
    assert creance.json()["code"] == "FONDS_INSUFFISANTS"

    caisse = compte(connecte, "Caisse 2", "100.00")
    creance = connecte.post("/api/v1/creances", json={
        "tiers_id": tier["id"], "montant": "20.00", "devise": "USD",
        "compte_id": caisse["id"],
    }).json()
    exces = connecte.post(
        f"/api/v1/creances/{creance['id']}/remboursements",
        json={"compte_id": caisse["id"], "montant": "25.00", "devise": "USD"},
    )
    assert exces.status_code == 422
    assert exces.json()["code"] == "EXCEDENT_REMBOURSEMENT"
