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


def creer_revenu(c: TestClient, compte_id: int, confirmer_doublon: bool = False) -> dict:
    categorie = c.get("/api/v1/categories", params={"sens": "REVENU"}).json()[0]
    corps = {
        "compte_id": compte_id, "montant": "50.00", "devise": "USD",
        "categorie_id": categorie["id"], "nature": "REGULIER", "description": "Salaire",
    }
    if confirmer_doublon:
        corps["confirmer_doublon"] = True
    r = c.post("/api/v1/revenus", json=corps)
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


def test_reaffecter_les_sources_avec_validation_et_historique(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    depense = connecte.get("/api/v1/categories", params={"sens": "DEPENSE"}).json()[0]
    operation = connecte.post("/api/v1/depenses", json={
        "compte_id": compte["id"], "montant": "20.00", "devise": "USD",
        "categorie_id": depense["id"], "nature": "NECESSAIRE",
    }).json()
    operation_id = operation["operation"]["id"]
    paiement_id = operation["paiements"][0]["id"]
    source_initiale = operation["allocations"][0]["source_id"]

    creer_revenu(connecte, compte["id"])
    source_revenu = next(s for s in connecte.get(
        f"/api/v1/comptes/{compte['id']}/sources"
    ).json() if s["nature_source"] == "REVENU")
    alimentation = connecte.get("/api/v1/categories", params={"sens": "DEPENSE"}).json()[0]
    consomme = connecte.post("/api/v1/depenses", json={
        "compte_id": compte["id"], "montant": "45.00", "devise": "USD",
        "categorie_id": alimentation["id"], "nature": "NECESSAIRE",
        "sources": [{"source_id": source_revenu["id"], "montant": "45.00"}],
    })
    assert consomme.status_code == 201

    refus = connecte.post(f"/api/v1/operations/{operation_id}/reaffectation-sources", json={
        "allocations": [{"paiement_id": paiement_id, "source_id": source_revenu["id"], "montant": "20.00"}],
        "motif": "Correction",
    })
    assert refus.status_code == 422

    creer_revenu(connecte, compte["id"], confirmer_doublon=True)
    source_revenu = [s for s in connecte.get(
        f"/api/v1/comptes/{compte['id']}/sources"
    ).json() if s["nature_source"] == "REVENU"][-1]
    reaffectation = connecte.post(f"/api/v1/operations/{operation_id}/reaffectation-sources", json={
        "allocations": [{"paiement_id": paiement_id, "source_id": source_revenu["id"], "montant": "20.00"}],
        "motif": "Correction de la source",
    })
    assert reaffectation.status_code == 200, reaffectation.text
    assert reaffectation.json()["allocations"][0]["source_id"] == source_revenu["id"]
    assert reaffectation.json()["allocations"][0]["montant_depense"] == {
        "montant": "20.00", "devise": "USD",
    }

    evenements = connecte.get("/api/v1/evenements").json()["elements"]
    evenement = next(e for e in evenements if e["type_evenement"] == "REAFFECTATION")
    assert evenement["ancienne_valeur"]["allocations"][0]["source_id"] == source_initiale
    assert evenement["nouvelle_valeur"]["allocations"][0]["source_id"] == source_revenu["id"]


def test_reaffectation_respecte_le_disponible_apres_un_transfert_sortant(connecte: TestClient) -> None:
    compte = creer_compte(connecte, solde="100.00")
    destination = creer_compte(connecte, nom="Destination", solde="0")
    categorie = connecte.get("/api/v1/categories", params={"sens": "DEPENSE"}).json()[0]
    depense = connecte.post("/api/v1/depenses", json={
        "compte_id": compte["id"], "montant": "40.00", "devise": "USD",
        "categorie_id": categorie["id"], "nature": "NECESSAIRE",
    }).json()
    paiement_id = depense["paiements"][0]["id"]
    operation_id = depense["operation"]["id"]
    creer_revenu(connecte, compte["id"])
    source_revenu = next(s for s in connecte.get(
        f"/api/v1/comptes/{compte['id']}/sources"
    ).json() if s["nature_source"] == "REVENU")
    transfert = connecte.post("/api/v1/transferts", json={
        "compte_source_id": compte["id"], "devise_source": "USD",
        "compte_destination_id": destination["id"], "devise_destination": "USD",
        "montant": "100.00",
    })
    assert transfert.status_code == 201, transfert.text

    refus = connecte.post(f"/api/v1/operations/{operation_id}/reaffectation-sources", json={
        "allocations": [{
            "paiement_id": paiement_id, "source_id": source_revenu["id"], "montant": "40.00",
        }],
        "motif": "Respecter le disponible courant",
    })
    assert refus.status_code == 422
    assert refus.json()["code"] == "VALIDATION"
