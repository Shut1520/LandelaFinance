"""Aides partagées des tests d'analyses et de rapports (L3-AN)."""
from __future__ import annotations

from fastapi.testclient import TestClient


def creer_compte(c: TestClient, nom: str = "Portefeuille", devise: str = "USD", solde: str = "100000.00") -> dict:
    r = c.post("/api/v1/comptes", json={
        "nom": nom, "type_compte": "ESPECES",
        "devises": [{"devise": devise, "solde_initial": solde}],
    })
    assert r.status_code == 201, r.text
    return r.json()


def categories(c: TestClient, sens: str = "DEPENSE") -> list[dict]:
    r = c.get("/api/v1/categories", params={"sens": sens})
    assert r.status_code == 200, r.text
    return r.json()


def depenser(
    c: TestClient, compte_id: int, categorie_id: int, montant: str,
    nature: str = "NECESSAIRE", date: str = "2026-12-02T12:00:00Z", devise: str = "USD",
    description: str | None = None, prevision_id: int | None = None,
) -> dict:
    corps = {
        "compte_id": compte_id, "montant": montant, "devise": devise,
        "categorie_id": categorie_id, "nature": nature, "date_operation": date,
    }
    if description is not None:
        corps["description"] = description
    if prevision_id is not None:
        corps["prevision_id"] = prevision_id
    r = c.post("/api/v1/depenses", json=corps)
    assert r.status_code == 201, r.text
    corps_reponse = r.json()
    return corps_reponse.get("operation", corps_reponse)


def encaisser(
    c: TestClient, compte_id: int, categorie_id: int, montant: str,
    date: str = "2026-12-01T12:00:00Z",
) -> dict:
    r = c.post("/api/v1/revenus", json={
        "compte_id": compte_id, "montant": montant, "devise": "USD",
        "categorie_id": categorie_id, "nature": "REGULIER", "date_operation": date,
    })
    assert r.status_code == 201, r.text
    return r.json()


def creer_budget_categorie(
    c: TestClient, categorie_id: int, limite: str,
    debut: str = "2026-12-01", fin: str = "2026-12-31", libelle: str = "Budget du mois",
) -> dict:
    r = c.post("/api/v1/budgets", json={
        "libelle": libelle, "portee": "PAR_CATEGORIE", "devise": "USD",
        "periode_debut": debut, "periode_fin": fin,
        "limites": [{"categorie_id": categorie_id, "montant": limite}],
    })
    assert r.status_code == 201, r.text
    return r.json()


def creer_prevision(c: TestClient, categorie_id: int, montant: str = "500.00", date: str = "2026-12-15") -> dict:
    r = c.post("/api/v1/previsions", json={
        "libelle": "Loyer", "montant": montant, "devise": "USD",
        "categorie_id": categorie_id, "date_echeance": date,
    })
    assert r.status_code == 201, r.text
    return r.json()


def epargner(
    c: TestClient, compte_source_id: int, montant: str, date: str = "2026-12-03T12:00:00Z",
) -> dict:
    coffre = c.post("/api/v1/comptes", json={
        "nom": "Coffre", "type_compte": "EPARGNE",
        "devises": [{"devise": "USD", "solde_initial": "0.00"}],
    })
    assert coffre.status_code == 201, coffre.text
    objectif = c.post("/api/v1/objectifs-epargne", json={
        "nom": "Réserve", "cible": "10000.00", "devise": "USD",
        "compte_epargne_id": coffre.json()["id"],
    })
    assert objectif.status_code == 201, objectif.text
    contribution = c.post(
        f"/api/v1/objectifs-epargne/{objectif.json()['id']}/contributions",
        json={
            "compte_source_id": compte_source_id, "montant": montant, "devise": "USD",
            "date_operation": date,
        },
    )
    assert contribution.status_code == 201, contribution.text
    return contribution.json()
