"""HIS-01 à HIS-08 : lecture, modification, annulation et journaux."""
from __future__ import annotations

import sqlite3

from fastapi import FastAPI
from fastapi.testclient import TestClient


def creer_compte(c: TestClient, nom: str = "Portefeuille", solde: str = "100.00") -> dict:
    r = c.post("/api/v1/comptes", json={
        "nom": nom, "type_compte": "ESPECES",
        "devises": [{"devise": "USD", "solde_initial": solde}],
    })
    assert r.status_code == 201, r.text
    return r.json()


def creer_revenu(c: TestClient, compte_id: int) -> dict:
    categorie = c.get("/api/v1/categories", params={"sens": "REVENU"}).json()[0]
    r = c.post("/api/v1/revenus", json={
        "compte_id": compte_id, "montant": "50.00", "devise": "USD",
        "categorie_id": categorie["id"], "nature": "REGULIER", "description": "Salaire",
    })
    assert r.status_code == 201, r.text
    return r.json()


def test_lister_rechercher_et_lire(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    revenu = creer_revenu(connecte, compte["id"])
    operation_id = revenu["operation"]["id"]

    liste = connecte.get("/api/v1/operations", params={"texte": "Salaire"})
    assert liste.status_code == 200
    assert [e["id"] for e in liste.json()["elements"]] == [operation_id]

    detail = connecte.get(f"/api/v1/operations/{operation_id}")
    assert detail.status_code == 200
    assert detail.json()["operation"]["description"] == "Salaire"
    assert detail.json()["mouvements"][0]["montant"]["montant"] == "50.00"
    assert connecte.get("/api/v1/operations/999").json()["code"] == "NON_TROUVE"


def test_modifier_motif_obligatoire_et_annuler_avec_confirmation(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    operation_id = creer_revenu(connecte, compte["id"])["operation"]["id"]

    sans_motif = connecte.patch(f"/api/v1/operations/{operation_id}", json={"description": "Prime"})
    assert sans_motif.status_code == 422
    assert sans_motif.json()["code"] == "VALIDATION"

    modification = connecte.patch(f"/api/v1/operations/{operation_id}", json={
        "description": "Prime corrigée",
        "montant": "60.00",
        "motif_modification": "Erreur de saisie",
    })
    assert modification.status_code == 200, modification.text
    assert modification.json()["operation"]["description"] == "Prime corrigée"
    assert modification.json()["operation"]["montant"]["montant"] == "60.00"

    sans_confirmation = connecte.post(f"/api/v1/operations/{operation_id}/annulation", json={
        "motif": "Saisie erronée", "confirmation": False,
    })
    assert sans_confirmation.status_code == 422
    assert sans_confirmation.json()["code"] == "CONFIRMATION_REQUISE"

    annulation = connecte.post(f"/api/v1/operations/{operation_id}/annulation", json={
        "motif": "Saisie erronée", "confirmation": True,
    })
    assert annulation.status_code == 200
    assert annulation.json()["operation"]["statut"] == "ANNULEE"
    relance = connecte.post(f"/api/v1/operations/{operation_id}/annulation", json={
        "motif": "Encore", "confirmation": True,
    })
    assert relance.status_code == 409
    assert relance.json()["code"] == "OPERATION_ANNULEE"


def test_dependances_evenements_et_refus(connecte: TestClient) -> None:
    compte = creer_compte(connecte, solde="5.00")
    operation_id = creer_revenu(connecte, compte["id"])["operation"]["id"]

    dependances = connecte.get(f"/api/v1/operations/{operation_id}/dependances")
    assert dependances.status_code == 200
    assert dependances.json()["annulable"] is True

    evenements = connecte.get("/api/v1/evenements")
    assert evenements.status_code == 200
    assert any(e["type_evenement"] == "CREATION" for e in evenements.json()["elements"])

    categorie = connecte.get("/api/v1/categories", params={"sens": "DEPENSE"}).json()[0]
    refus = connecte.post("/api/v1/depenses", json={
        "compte_id": compte["id"], "montant": "100.00", "devise": "USD",
        "categorie_id": categorie["id"], "nature": "NECESSAIRE",
    })
    assert refus.status_code == 422
    actions = connecte.get("/api/v1/actions-refusees")
    assert actions.status_code == 200
    assert actions.json()["elements"]
    assert actions.json()["elements"][0]["motif_refus"] == "FONDS_INSUFFISANTS"
