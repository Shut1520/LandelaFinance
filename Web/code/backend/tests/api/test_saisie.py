"""OPE-01 à OPE-04 : revenus, dépenses, simulation et transferts."""
from __future__ import annotations

import sqlite3

from fastapi import FastAPI
from fastapi.testclient import TestClient


def categorie(client: TestClient, sens: str, nom: str) -> int:
    r = client.get("/api/v1/categories", params={"sens": sens, "active": "true"})
    assert r.status_code == 200
    return next(c["id"] for c in r.json() if c["nom"] == nom)


def compte(client: TestClient, nom: str, devise: str = "USD", solde: str = "100.00") -> dict:
    r = client.post("/api/v1/comptes", json={
        "nom": nom,
        "type_compte": "ESPECES",
        "devises": [{"devise": devise, "solde_initial": solde}],
    })
    assert r.status_code == 201, r.text
    return r.json()


def test_revenu_enregistre_mouvement_et_source(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille")
    salaire = categorie(connecte, "REVENU", "Salaire")
    r = connecte.post("/api/v1/revenus", json={
        "compte_id": portefeuille["id"],
        "montant": "250.00",
        "devise": "USD",
        "categorie_id": salaire,
        "nature": "REGULIER",
        "description": "Salaire",
    })
    assert r.status_code == 201, r.text
    detail = r.json()
    assert detail["operation"]["type_operation"] == "REVENU"
    assert detail["operation"]["montant"] == {"montant": "250.00", "devise": "USD"}
    assert detail["mouvements"][0]["montant"] == {"montant": "250.00", "devise": "USD"}

    relance = connecte.post("/api/v1/revenus", headers={"Idempotency-Key": "revenu-1"}, json={
        "compte_id": portefeuille["id"], "montant": "250.00", "devise": "USD",
        "categorie_id": salaire, "nature": "REGULIER",
    })
    autre = connecte.post("/api/v1/revenus", headers={"Idempotency-Key": "revenu-1"}, json={
        "compte_id": portefeuille["id"], "montant": "251.00", "devise": "USD",
        "categorie_id": salaire, "nature": "REGULIER",
    })
    assert relance.status_code == 201
    assert autre.status_code == 422


def test_depense_simule_et_refuse_sans_fonds(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Caisse", solde="20.00")
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")

    simulation = connecte.post("/api/v1/depenses/simulation", json={
        "compte_id": portefeuille["id"], "montant": "25.00", "devise": "USD"
    })
    assert simulation.status_code == 200
    assert simulation.json()["suffisant"] is False

    r = connecte.post("/api/v1/depenses", json={
        "compte_id": portefeuille["id"],
        "montant": "25.00",
        "devise": "USD",
        "categorie_id": alimentation,
        "nature": "NECESSAIRE",
    })
    assert r.status_code == 422
    assert r.json()["code"] == "FONDS_INSUFFISANTS"


def test_depense_et_transfert(connecte: TestClient) -> None:
    source = compte(connecte, "Source", solde="100.00")
    destination = compte(connecte, "Destination", solde="10.00")
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")

    depense = connecte.post("/api/v1/depenses", json={
        "compte_id": source["id"], "montant": "35.00", "devise": "USD",
        "categorie_id": alimentation, "nature": "UTILE", "description": "Courses",
    })
    assert depense.status_code == 201, depense.text
    assert depense.json()["operation"]["nature"] == "UTILE"
    assert depense.json()["mouvements"][0]["montant"] == {"montant": "-35.00", "devise": "USD"}

    transfert = connecte.post("/api/v1/transferts", json={
        "compte_source_id": source["id"], "devise_source": "USD",
        "compte_destination_id": destination["id"], "devise_destination": "USD",
        "montant": "20.00", "description": "Réapprovisionner",
    })
    assert transfert.status_code == 201, transfert.text
    mouvements = transfert.json()["mouvements"]
    assert {m["montant"]["montant"] for m in mouvements} == {"-20.00", "20.00"}


def test_session_et_devises_invalides(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "USD seul")
    r = connecte.post("/api/v1/revenus", json={
        "compte_id": portefeuille["id"], "montant": "10", "devise": "CDF",
        "categorie_id": 12, "nature": "REGULIER",
    })
    assert r.status_code == 422
    assert r.json()["code"] == "DEVISE_NON_TENUE"

    r = connecte.post("/api/v1/depenses/simulation", json={
        "compte_id": 999, "montant": "10", "devise": "USD",
    })
    assert r.json()["code"] == "NON_TROUVE"
