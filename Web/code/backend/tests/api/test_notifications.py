"""ALE-04/ALE-05 : notifications externes facultatives (UC-047 ; CA-BU-07)."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.testclient import TestClient

from tests.api.aides_analyses import categories, creer_compte, depenser


def _configurer(connecte: TestClient, actif: bool = True) -> dict:
    r = connecte.put("/api/v1/notifications-externes", json={
        "canal": "EMAIL", "actif": actif, "destination": "emma@exemple.test",
    })
    assert r.status_code == 200, r.text
    return r.json()


def _declencher_alerte(connecte: TestClient, app: FastAPI) -> dict:
    app.state.horloge = lambda: datetime(2026, 12, 8, tzinfo=timezone.utc)
    compte = creer_compte(connecte, solde="1000.00")
    alimentation = categories(connecte)[0]
    budget = connecte.post("/api/v1/budgets", json={
        "libelle": "Budget décembre", "portee": "GLOBAL", "devise": "USD",
        "periode_debut": "2026-12-01", "periode_fin": "2026-12-31",
        "seuil_alerte_pct": 80, "montant_global": "100.00",
    }).json()
    assert budget["id"]
    depenser(connecte, compte["id"], alimentation["id"], "85.00", date="2026-12-08T12:00:00Z")
    evaluation = connecte.post("/api/v1/alertes/evaluation")
    assert evaluation.status_code == 200, evaluation.text
    assert len(evaluation.json()) == 1
    return evaluation.json()[0]


def test_defaut_desactive(connecte: TestClient) -> None:
    r = connecte.get("/api/v1/notifications-externes")
    assert r.status_code == 200, r.text
    vue = r.json()
    assert vue["actif"] is False
    assert vue["canal"] is None
    assert vue["destination"] is None
    assert vue["envoi_actif"] is False
    assert vue["dernieres_notifications"] == []


def test_configurer_puis_lire(connecte: TestClient) -> None:
    vue = _configurer(connecte)
    assert vue["actif"] is True and vue["canal"] == "EMAIL"
    assert vue["destination"] == "emma@exemple.test"
    assert vue["envoi_actif"] is False  # pas de connecteur dans cette installation

    relu = connecte.get("/api/v1/notifications-externes").json()
    assert relu["actif"] is True and relu["destination"] == "emma@exemple.test"

    desactive = connecte.put("/api/v1/notifications-externes", json={"actif": False})
    assert desactive.status_code == 200 and desactive.json()["actif"] is False


def test_actif_sans_destination_ou_canal_refuse(connecte: TestClient) -> None:
    sans_destination = connecte.put("/api/v1/notifications-externes", json={
        "canal": "EMAIL", "actif": True,
    })
    assert sans_destination.status_code == 422 and sans_destination.json()["code"] == "VALIDATION"
    assert sans_destination.json()["details"]["champ"] == "destination"

    sans_canal = connecte.put("/api/v1/notifications-externes", json={
        "actif": True, "destination": "emma@exemple.test",
    })
    assert sans_canal.status_code == 422 and sans_canal.json()["code"] == "VALIDATION"
    assert sans_canal.json()["details"]["champ"] == "canal"

    inconnu = connecte.put("/api/v1/notifications-externes", json={
        "actif": False, "champ_inconnu": True,
    })
    assert inconnu.status_code == 422 and inconnu.json()["code"] == "VALIDATION"


def test_evaluation_journalise_une_seule_fois(connecte: TestClient, app: FastAPI) -> None:
    _configurer(connecte)
    alerte = _declencher_alerte(connecte, app)

    vue = connecte.get("/api/v1/notifications-externes").json()
    assert len(vue["dernieres_notifications"]) == 1
    notification = vue["dernieres_notifications"][0]
    assert notification["alerte_id"] == alerte["id"]
    assert notification["canal"] == "EMAIL"
    assert notification["destination"] == "emma@exemple.test"
    assert notification["statut"] == "NON_ENVOYEE"
    assert "non configuré" in notification["raison"]

    # Même situation réévaluée : pas de répétition inutile.
    assert connecte.post("/api/v1/alertes/evaluation").json() == []
    vue2 = connecte.get("/api/v1/notifications-externes").json()
    assert len(vue2["dernieres_notifications"]) == 1


def test_inactif_ne_journalise_pas(connecte: TestClient, app: FastAPI) -> None:
    _declencher_alerte(connecte, app)  # configuration jamais activée
    vue = connecte.get("/api/v1/notifications-externes").json()
    assert vue["actif"] is False
    assert vue["dernieres_notifications"] == []


def test_notifications_exigent_session(client: TestClient) -> None:
    assert client.get("/api/v1/notifications-externes").status_code == 401
    assert client.put("/api/v1/notifications-externes", json={"actif": True}).status_code == 401
