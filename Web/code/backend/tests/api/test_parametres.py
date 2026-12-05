"""PAR-01 et PAR-02 : lecture et modification validée des paramètres."""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def connecte(client: TestClient) -> TestClient:
    r = client.post("/api/v1/auth/acces", json={"nom_utilisateur": "emma", "mot_de_passe": "motdepasse-solide"})
    assert r.status_code == 201
    return client


def test_lister(connecte: TestClient) -> None:
    r = connecte.get("/api/v1/parametres")
    assert r.status_code == 200
    valeurs = {p["cle"]: p["valeur"] for p in r.json()}
    assert valeurs == {
        "devise_reference": "USD", "periode_defaut": "MOIS_COURANT", "tolerance_doublon_jours": "1",
        "seuil_alerte_budget_pct": "80", "inactivite_minutes": "15", "sauvegarde_auto_frequence": "QUOTIDIENNE",
    }
    assert all(p["modifie_le"].endswith("Z") for p in r.json())


@pytest.mark.parametrize("cle, valeur, attendu", [
    ("devise_reference", "CDF", "CDF"), ("periode_defaut", "ANNEE", "ANNEE"), ("tolerance_doublon_jours", "03", "3"),
    ("seuil_alerte_budget_pct", "100", "100"), ("inactivite_minutes", "30", "30"),
    ("sauvegarde_auto_frequence", "HEBDOMADAIRE", "HEBDOMADAIRE"),
])
def test_modifier(connecte: TestClient, cle: str, valeur: str, attendu: str) -> None:
    r = connecte.put(f"/api/v1/parametres/{cle}", json={"valeur": valeur})
    assert r.status_code == 200, r.text
    assert r.json()["cle"] == cle and r.json()["valeur"] == attendu


@pytest.mark.parametrize("cle, valeur", [
    ("devise_reference", "EUR"), ("periode_defaut", "PERSONNALISEE"), ("tolerance_doublon_jours", "-1"),
    ("seuil_alerte_budget_pct", "0"), ("seuil_alerte_budget_pct", "101"), ("inactivite_minutes", "abc"),
    ("inactivite_minutes", "0"), ("sauvegarde_auto_frequence", "JAMAIS"),
])
def test_valeur_refusee(connecte: TestClient, cle: str, valeur: str) -> None:
    r = connecte.put(f"/api/v1/parametres/{cle}", json={"valeur": valeur})
    assert r.status_code == 422 and r.json()["code"] == "VALIDATION"


def test_cle_inconnue(connecte: TestClient) -> None:
    r = connecte.put("/api/v1/parametres/inconnue", json={"valeur": "1"})
    assert r.status_code == 404 and r.json()["code"] == "NON_TROUVE"


def test_inactivite_modifiee_s_applique(connecte: TestClient) -> None:
    connecte.put("/api/v1/parametres/inactivite_minutes", json={"valeur": "45"})
    assert connecte.get("/api/v1/auth/session").json()["expire_apres_minutes"] == 45
