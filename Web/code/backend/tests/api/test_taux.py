"""FXR-01 à FXR-04 : taux USD/CDF fixé par l'utilisateur, historique et simulation."""
from __future__ import annotations

import sqlite3

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

URL = "/api/v1/taux-change"


def test_taux_non_initialise(connecte: TestClient) -> None:
    r = connecte.get(f"{URL}/courant")
    assert r.status_code == 409 and r.json()["code"] == "TAUX_NON_INITIALISE"
    r = connecte.post("/api/v1/conversions/simulation", json={"montant": "1", "devise_source": "USD", "devise_cible": "CDF"})
    assert r.json()["code"] == "TAUX_NON_INITIALISE"


def test_fixer_puis_modifier_avec_motif(connecte: TestClient, app: FastAPI) -> None:
    r = connecte.post(URL, json={"taux": "2750"})
    assert r.status_code == 201
    premier = r.json()
    assert premier["taux"] == "2750.0000" and "ancien_taux" not in premier and "motif" not in premier
    assert (premier["devise_base"], premier["devise_cible"]) == ("USD", "CDF")
    sans_motif = connecte.post(URL, json={"taux": "2800"})
    assert sans_motif.status_code == 422 and sans_motif.json()["code"] == "MOTIF_REQUIS"
    assert sans_motif.json()["details"]["champ"] == "motif"
    assert connecte.post(URL, json={"taux": "2800", "motif": "   "}).json()["code"] == "MOTIF_REQUIS"
    second = connecte.post(URL, json={"taux": "2800.5", "motif": "Marché"}).json()
    assert second["ancien_taux"] == "2750.0000" and second["motif"] == "Marché"
    assert connecte.get(f"{URL}/courant").json() == second
    with sqlite3.connect(app.state.db.db_path) as conn:
        assert conn.execute("SELECT COUNT(*) FROM evenement_historique WHERE type_evenement = 'FIXATION_TAUX'").fetchone()[0] == 2


@pytest.mark.parametrize("taux", ["0", "-1", "abc", "1.12345", ""])
def test_taux_invalide(connecte: TestClient, taux: str) -> None:
    r = connecte.post(URL, json={"taux": taux})
    assert r.status_code == 422 and r.json()["code"] == "VALIDATION"


def test_idempotence_fixation(connecte: TestClient) -> None:
    r1 = connecte.post(URL, json={"taux": "2800"}, headers={"Idempotency-Key": "t-1"})
    r2 = connecte.post(URL, json={"taux": "2800"}, headers={"Idempotency-Key": "t-1"})
    assert r1.json() == r2.json() and len(connecte.get(URL).json()["elements"]) == 1


def test_historique_pagine(connecte: TestClient) -> None:
    connecte.post(URL, json={"taux": "2700"})
    for t in ("2750", "2800"):
        connecte.post(URL, json={"taux": t, "motif": "maj"})
    page1 = connecte.get(URL, params={"limite": 2}).json()
    page2 = connecte.get(URL, params={"limite": 2, "curseur": page1["curseur_suivant"]}).json()
    assert [t["taux"] for t in page1["elements"] + page2["elements"]] == ["2800.0000", "2750.0000", "2700.0000"]
    assert "curseur_suivant" not in page2
    ancien = connecte.get(URL, params={"periode": "PERSONNALISEE", "debut": "2000-01-01", "fin": "2000-12-31"}).json()
    assert ancien == {"elements": []}


@pytest.mark.parametrize("corps, attendu", [
    ({"montant": "10.00", "devise_source": "USD", "devise_cible": "CDF"}, ("28000", "COURANT")),
    ({"montant": "1401", "devise_source": "CDF", "devise_cible": "USD"}, ("0.50", "COURANT")),
    ({"montant": "1400", "devise_source": "CDF", "devise_cible": "USD", "taux": "2799"}, ("0.50", "PONCTUEL")),
])
def test_simulation(connecte: TestClient, corps: dict, attendu: tuple) -> None:
    connecte.post(URL, json={"taux": "2800"})
    r = connecte.post("/api/v1/conversions/simulation", json=corps)
    assert r.status_code == 200, r.text
    assert (r.json()["cible"]["montant"], r.json()["origine_taux"]) == attendu
    assert ("taux_change_id" in r.json()) == (attendu[1] == "COURANT")


@pytest.mark.parametrize("corps", [
    {"montant": "1", "devise_source": "USD", "devise_cible": "USD"},
    {"montant": "-1", "devise_source": "USD", "devise_cible": "CDF"},
    {"montant": "1", "devise_source": "EUR", "devise_cible": "CDF"},
])
def test_simulation_refusee(connecte: TestClient, corps: dict) -> None:
    connecte.post(URL, json={"taux": "2800"})
    assert connecte.post("/api/v1/conversions/simulation", json=corps).status_code == 422


def test_simulation_d_un_montant_nul(connecte: TestClient) -> None:
    connecte.post(URL, json={"taux": "2800"})
    r = connecte.post("/api/v1/conversions/simulation", json={"montant": "0", "devise_source": "USD", "devise_cible": "CDF"})
    assert r.status_code == 200 and r.json()["cible"] == {"montant": "0", "devise": "CDF"}
