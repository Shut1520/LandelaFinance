"""CAT-01 à CAT-05 : catégories par défaut, personnalisées et filtres."""
from __future__ import annotations

import sqlite3

from fastapi import FastAPI
from fastapi.testclient import TestClient


URL = "/api/v1/categories"


def test_categories_initiales_et_filtrage(connecte: TestClient) -> None:
    toutes = connecte.get(URL).json()
    assert len(toutes) == 15
    assert {c["sens"] for c in toutes} == {"REVENU", "DEPENSE"}
    assert all(c["personnalisee"] is False for c in toutes)
    assert all(c["active"] is True for c in toutes)
    depenses = connecte.get(URL, params={"sens": "DEPENSE", "active": "true"}).json()
    revenus = connecte.get(URL, params={"sens": "REVENU"}).json()
    assert len(depenses) == 11
    assert len(revenus) == 4


def test_creer_modifier_desactiver_puis_reactiver(connecte: TestClient) -> None:
    cree = connecte.post(URL, json={"nom": "  Jardin  ", "sens": "DEPENSE"})
    assert cree.status_code == 201
    categorie = cree.json()
    assert categorie["nom"] == "Jardin"
    assert categorie["sens"] == "DEPENSE"
    assert categorie["personnalisee"] is True
    assert categorie["active"] is True

    modifiee = connecte.patch(f"{URL}/{categorie['id']}", json={"nom": "Potager"})
    assert modifiee.status_code == 200
    assert modifiee.json()["nom"] == "Potager"

    desactivee = connecte.post(f"{URL}/{categorie['id']}/desactivation")
    assert desactivee.status_code == 200
    assert desactivee.json()["active"] is False
    assert [c["id"] for c in connecte.get(URL, params={"sens": "DEPENSE", "active": "false"}).json()] == [categorie["id"]]

    reactiver = connecte.post(f"{URL}/{categorie['id']}/reactivation")
    assert reactiver.status_code == 200
    assert reactiver.json()["active"] is True


def test_validations_doublon_et_categorie_defaut(connecte: TestClient) -> None:
    assert connecte.post(URL, json={"nom": "   ", "sens": "DEPENSE"}).status_code == 422
    assert connecte.post(URL, json={"nom": "Fête", "sens": "INCONNU"}).status_code == 422
    assert connecte.post(URL, json={"nom": "Alimentation", "sens": "DEPENSE"}).status_code == 422

    categorie = connecte.post(URL, json={"nom": "Divers", "sens": "REVENU"}).json()
    autre = connecte.post(URL, json={"nom": " divers ", "sens": "REVENU"})
    assert autre.status_code == 422

    defaut = connecte.get(URL, params={"sens": "DEPENSE"}).json()[0]
    assert connecte.patch(f"{URL}/{defaut['id']}", json={"nom": "Courses"}).status_code == 403
    assert connecte.post(f"{URL}/{defaut['id']}/desactivation").status_code == 403

    assert connecte.patch(f"{URL}/999", json={"nom": "X"}).json()["code"] == "NON_TROUVE"
    assert connecte.patch(f"{URL}/0", json={"nom": "X"}).status_code == 422


def test_session_exigee(client: TestClient) -> None:
    assert client.get(URL).status_code == 401
    assert client.post(URL, json={"nom": "Test", "sens": "REVENU"}).status_code == 401


def test_qualifier_depense(connecte: TestClient, app: FastAPI) -> None:
    with sqlite3.connect(app.state.db.db_path) as conn:
        conn.execute("PRAGMA foreign_keys = ON")
        categorie_id = conn.execute(
            "SELECT id FROM categorie WHERE nom = 'Alimentation' AND sens = 'DEPENSE'"
        ).fetchone()[0]
        operation_id = conn.execute(
            "INSERT INTO operation (type_operation, date_operation, description, montant_mineur, devise_code) "
            "VALUES ('DEPENSE', '2099-01-01', 'Marché', 3500, 'USD')"
        ).lastrowid
        conn.execute(
            "INSERT INTO depense (operation_id, categorie_id, nature) VALUES (?, ?, 'NECESSAIRE')",
            (operation_id, categorie_id),
        )

    reponse = connecte.post(f"/api/v1/depenses/{operation_id}/qualification", json={"nature": "EVITABLE"})
    assert reponse.status_code == 200
    assert reponse.json()["operation"]["nature"] == "EVITABLE"
    assert reponse.json()["operation"]["categorie"]["nom"] == "Alimentation"

    assert connecte.post(
        f"/api/v1/depenses/{operation_id}/qualification", json={"nature": "IMPULSIVE"}
    ).status_code == 200
    assert connecte.post(
        f"/api/v1/depenses/999/qualification", json={"nature": "UTILE"}
    ).json()["code"] == "NON_TROUVE"
    assert connecte.post(
        f"/api/v1/depenses/{operation_id}/qualification", json={"nature": "INCONNUE"}
    ).status_code == 422
