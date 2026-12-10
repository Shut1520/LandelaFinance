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
    r = connecte.post("/api/v1/revenus", headers={"Idempotency-Key": "revenu-1"}, json={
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
        "categorie_id": salaire, "nature": "REGULIER", "description": "Salaire",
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
    sources_destination = connecte.get(f"/api/v1/comptes/{destination['id']}/sources").json()
    assert any(s["description"] == "Transfert reçu" and s["total"]["montant"] == "20.00"
               for s in sources_destination)


def test_depense_peut_repartir_entre_sources_enregistrees(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="100.00")
    salaire = categorie(connecte, "REVENU", "Salaire")
    depense = categorie(connecte, "DEPENSE", "Alimentation")
    initiale = connecte.get(f"/api/v1/comptes/{portefeuille['id']}/sources").json()[0]
    revenu = connecte.post("/api/v1/revenus", json={
        "compte_id": portefeuille["id"], "montant": "50.00", "devise": "USD",
        "categorie_id": salaire, "nature": "REGULIER",
    })
    assert revenu.status_code == 201
    source_revenu = next(s for s in connecte.get(
        f"/api/v1/comptes/{portefeuille['id']}/sources"
    ).json() if s["nature_source"] == "REVENU")

    refus = connecte.post("/api/v1/depenses", json={
        "compte_id": portefeuille["id"], "montant": "60.00", "devise": "USD",
        "categorie_id": depense, "nature": "NECESSAIRE",
        "sources": [{"source_id": source_revenu["id"], "montant": "60.00"}],
    })
    assert refus.status_code == 422 and refus.json()["code"] == "VALIDATION"

    operation = connecte.post("/api/v1/depenses", json={
        "compte_id": portefeuille["id"], "montant": "120.00", "devise": "USD",
        "categorie_id": depense, "nature": "NECESSAIRE",
        "sources": [
            {"source_id": initiale["id"], "montant": "70.00"},
            {"source_id": source_revenu["id"], "montant": "50.00"},
        ],
    })
    assert operation.status_code == 201, operation.text
    allocations = operation.json()["allocations"]
    assert [(a["source_id"], a["montant_depense"]["montant"]) for a in allocations] == [
        (initiale["id"], "70.00"), (source_revenu["id"], "50.00"),
    ]

    sources = connecte.get(f"/api/v1/comptes/{portefeuille['id']}/sources").json()
    restantes = {s["id"]: s["restant"]["montant"] for s in sources}
    assert restantes == {initiale["id"]: "30.00", source_revenu["id"]: "0.00"}


def test_annulation_libere_la_source_pour_une_nouvelle_depense(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="100.00")
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")
    source = connecte.get(f"/api/v1/comptes/{portefeuille['id']}/sources").json()[0]
    depense = connecte.post("/api/v1/depenses", json={
        "compte_id": portefeuille["id"], "montant": "50.00", "devise": "USD",
        "categorie_id": alimentation, "nature": "NECESSAIRE",
    })
    assert depense.status_code == 201
    operation_id = depense.json()["operation"]["id"]
    annulation = connecte.post(f"/api/v1/operations/{operation_id}/annulation", json={
        "motif": "Erreur de saisie", "confirmation": True,
    })
    assert annulation.status_code == 200
    assert connecte.get(f"/api/v1/comptes/{portefeuille['id']}/sources").json()[0]["restant"] == {
        "montant": "100.00", "devise": "USD",
    }

    nouvelle = connecte.post("/api/v1/depenses", json={
        "compte_id": portefeuille["id"], "montant": "100.00", "devise": "USD",
        "categorie_id": alimentation, "nature": "NECESSAIRE",
        "sources": [{"source_id": source["id"], "montant": "100.00"}],
    })
    assert nouvelle.status_code == 201, nouvelle.text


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
