"""BUD-01 à BUD-06 : budgets globaux, catégories, suivi, versions et clôture."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.testclient import TestClient


def compte(client: TestClient, nom: str = "Caisse", solde: str = "1000.00") -> dict:
    r = client.post("/api/v1/comptes", json={
        "nom": nom, "type_compte": "ESPECES",
        "devises": [{"devise": "USD", "solde_initial": solde}],
    })
    assert r.status_code == 201, r.text
    return r.json()


def test_budget_global_depenses_suivi_et_cloture(connecte: TestClient, app: FastAPI) -> None:
    app.state.horloge = lambda: datetime(2026, 12, 8, tzinfo=timezone.utc)
    caisse = compte(connecte)
    alimentation = connecte.get("/api/v1/categories", params={"sens": "DEPENSE"}).json()[0]

    budget = connecte.post("/api/v1/budgets", json={
        "libelle": "Mois de décembre",
        "portee": "GLOBAL",
        "devise": "USD",
        "periode_debut": "2026-12-01",
        "periode_fin": "2026-12-31",
        "seuil_alerte_pct": 80,
        "montant_global": "400.00",
    })
    assert budget.status_code == 201, budget.text
    budget = budget.json()
    assert budget["version"]["montant_global"] == {"montant": "400.00", "devise": "USD"}

    depense = connecte.post("/api/v1/depenses", json={
        "compte_id": caisse["id"], "montant": "350.00", "devise": "USD",
        "categorie_id": alimentation["id"], "nature": "NECESSAIRE",
        "date_operation": "2026-12-05T12:00:00Z",
    })
    assert depense.status_code == 201, depense.text

    suivi = connecte.get(f"/api/v1/budgets/{budget['id']}/suivi")
    assert suivi.status_code == 200, suivi.text
    suivi = suivi.json()
    assert suivi["depense"] == {"montant": "350.00", "devise": "USD"}
    assert suivi["limite"] == {"montant": "400.00", "devise": "USD"}
    assert suivi["reste"] == {"montant": "50.00", "devise": "USD"}
    assert suivi["consommation_pct"] == "87.50"

    modification = connecte.post(
        f"/api/v1/budgets/{budget['id']}/versions",
        json={
            "montant_global": "500.00",
            "seuil_alerte_pct": 75,
            "motif": "Augmentation du budget mensuel",
        },
    )
    assert modification.status_code == 201, modification.text
    modifie = modification.json()
    assert modifie["version"]["numero"] == 2
    assert modifie["version"]["montant_global"] == {"montant": "500.00", "devise": "USD"}
    assert len(modifie["versions"]) == 2

    cloture_avant_fin = connecte.post(f"/api/v1/budgets/{budget['id']}/cloture")
    assert cloture_avant_fin.status_code == 409
    assert cloture_avant_fin.json()["code"] == "ETAT_INVALIDE"

    app.state.horloge = lambda: datetime(2026, 12, 31, tzinfo=timezone.utc)
    reconnexion = connecte.post("/api/v1/auth/connexion", json={
        "nom_utilisateur": "emma",
        "mot_de_passe": "motdepasse-solide",
    })
    assert reconnexion.status_code == 200, reconnexion.text
    cloture = connecte.post(f"/api/v1/budgets/{budget['id']}/cloture")
    assert cloture.status_code == 200, cloture.text
    assert cloture.json()["statut"] == "CLOTURE"


def test_budget_par_categorie_et_limites_invalides(connecte: TestClient) -> None:
    alimentation = next(
        categorie for categorie in connecte.get("/api/v1/categories", params={"sens": "DEPENSE"}).json()
        if categorie["nom"] == "Alimentation"
    )

    budget = connecte.post("/api/v1/budgets", json={
        "libelle": "Alimentation mensuelle",
        "portee": "PAR_CATEGORIE",
        "devise": "USD",
        "periode_debut": "2026-12-01",
        "periode_fin": "2026-12-31",
        "limites": [{"categorie_id": alimentation["id"], "montant": "200.00"}],
    })
    assert budget.status_code == 201, budget.text

    suivi = connecte.get(f"/api/v1/budgets/{budget.json()['id']}/suivi")
    assert suivi.status_code == 200, suivi.text
    suivi = suivi.json()
    assert suivi["limite"] == {"montant": "200.00", "devise": "USD"}
    assert suivi["par_categorie"][0]["categorie_id"] == alimentation["id"]

    refus_global = connecte.post("/api/v1/budgets", json={
        "libelle": "Sans montant",
        "portee": "GLOBAL",
        "devise": "USD",
        "periode_debut": "2026-12-01",
        "periode_fin": "2026-12-31",
    })
    assert refus_global.status_code == 422
    assert refus_global.json()["details"]["champ"] == "montant_global"
