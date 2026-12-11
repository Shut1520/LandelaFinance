"""RAP-01 et RAP-02 : bilan mensuel et synthèse annuelle (UC-055, UC-056 ; EF-RA-001, EF-RA-002 ; CA-RA-01)."""
from __future__ import annotations

from fastapi.testclient import TestClient

from tests.api.aides_analyses import (
    categories, creer_budget_categorie, creer_compte, depenser, encaisser, epargner,
)


def test_ca_ra_01_bilan_mensuel_identique_au_tableau_de_bord(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    salaire = categories(connecte, "REVENU")[0]
    alimentation, transport = categories(connecte)[:2]
    encaisser(connecte, compte["id"], salaire["id"], "1000.00")
    depenser(connecte, compte["id"], alimentation["id"], "200.00")
    depenser(connecte, compte["id"], transport["id"], "100.00")
    epargner(connecte, compte["id"], "100.00")
    # Mois précédent pour la comparaison.
    encaisser(connecte, compte["id"], salaire["id"], "800.00", date="2026-11-01T12:00:00Z")
    depenser(connecte, compte["id"], alimentation["id"], "240.00", date="2026-11-10T12:00:00Z")

    r = connecte.get("/api/v1/rapports/mensuel", params={"mois": "2026-12"})
    assert r.status_code == 200, r.text
    corps = r.json()
    assert corps["mois"] == "2026-12"
    assert corps["periode"] == {"periode": "MOIS", "debut": "2026-12-01", "fin": "2026-12-31"}
    assert corps["revenus"] == {"montant": "1000.00", "devise": "USD"}
    assert corps["depenses"] == {"montant": "300.00", "devise": "USD"}
    assert corps["epargne"] == {"montant": "100.00", "devise": "USD"}
    assert corps["solde"] == {"montant": "700.00", "devise": "USD"}
    assert corps["taux_epargne"] == "10.00"
    par_categorie = {l["categorie"]: l for l in corps["depenses_par_categorie"]}
    assert par_categorie[alimentation["nom"]]["pourcentage"] == "66.67"
    assert par_categorie[transport["nom"]]["pourcentage"] == "33.33"
    assert corps["comparaison"]["periode_a"]["debut"] == "2026-11-01"
    assert corps["comparaison"]["revenus_a"] == {"montant": "800.00", "devise": "USD"}
    assert corps["comparaison"]["variation_revenus_pct"] == "25.00"
    assert corps["comparaison"]["variation_depenses"] == {"montant": "60.00", "devise": "USD"}
    assert any(c["code"] == "TAUX_EPARGNE" for c in corps["constats"])

    tableau = connecte.get("/api/v1/tableau-de-bord", params={
        "periode": "PERSONNALISEE", "debut": "2026-12-01", "fin": "2026-12-31",
    }).json()
    assert corps["revenus"] == tableau["revenus"]
    assert corps["depenses"] == tableau["depenses_nettes"]
    assert corps["epargne"] == tableau["epargne"]
    assert corps["solde"] == tableau["solde_periode"]


def test_bilan_mensuel_depenses_nettes_coherentes(connecte: TestClient) -> None:
    """D-AN-5 : tableau de bord, analyse, budget et bilan partagent le net (EF-RE-006)."""
    compte = creer_compte(connecte)
    salaire = categories(connecte, "REVENU")[0]
    alimentation = categories(connecte)[0]
    encaisser(connecte, compte["id"], salaire["id"], "500.00")
    operation = depenser(connecte, compte["id"], alimentation["id"], "100.00")
    remboursement = connecte.post(
        f"/api/v1/depenses/{operation['id']}/remboursements",
        json={"compte_id": compte["id"], "montant": "30.00", "devise": "USD"},
    )
    assert remboursement.status_code == 201, remboursement.text
    budget = creer_budget_categorie(connecte, alimentation["id"], "200.00")

    bilan = connecte.get("/api/v1/rapports/mensuel", params={"mois": "2026-12"}).json()
    assert bilan["depenses"] == {"montant": "70.00", "devise": "USD"}
    assert bilan["solde"] == {"montant": "430.00", "devise": "USD"}
    assert bilan["taux_epargne"] == "0.00"  # aucune épargne, revenus positifs

    tableau = connecte.get("/api/v1/tableau-de-bord", params={
        "periode": "PERSONNALISEE", "debut": "2026-12-01", "fin": "2026-12-31",
    }).json()
    assert tableau["depenses_nettes"] == {"montant": "70.00", "devise": "USD"}

    analyse = connecte.get("/api/v1/analyses/depenses", params={
        "periode": "PERSONNALISEE", "debut": "2026-12-01", "fin": "2026-12-31",
    }).json()
    assert analyse["total"] == {"montant": "70.00", "devise": "USD"}

    suivi = connecte.get(f"/api/v1/budgets/{budget['id']}/suivi").json()
    assert suivi["depense"] == {"montant": "70.00", "devise": "USD"}
    assert bilan["budgets"][0]["depense"] == {"montant": "70.00", "devise": "USD"}
    assert bilan["budgets"][0]["par_categorie"][0]["depense"] == {"montant": "70.00", "devise": "USD"}


def test_bilan_mensuel_vide_et_invalide(connecte: TestClient) -> None:
    corps = connecte.get("/api/v1/rapports/mensuel", params={"mois": "2027-01"}).json()
    assert corps["revenus"] == {"montant": "0.00", "devise": "USD"}
    assert corps["depenses"] == {"montant": "0.00", "devise": "USD"}
    assert corps["taux_epargne"] is None
    assert corps["depenses_par_categorie"] == []
    assert corps["budgets"] == []

    assert connecte.get("/api/v1/rapports/mensuel", params={"mois": "2026-13"}).status_code == 422
    assert connecte.get("/api/v1/rapports/mensuel").status_code == 422


def test_rapports_exigent_session(client: TestClient) -> None:
    assert client.get("/api/v1/rapports/mensuel", params={"mois": "2026-12"}).status_code == 401
    assert client.get("/api/v1/rapports/annuel", params={"annee": 2026}).status_code == 401


def test_synthese_annuelle_douze_mois_et_totaux(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    salaire = categories(connecte, "REVENU")[0]
    alimentation = categories(connecte)[0]
    encaisser(connecte, compte["id"], salaire["id"], "600.00", date="2026-01-01T12:00:00Z")
    depenser(connecte, compte["id"], alimentation["id"], "120.00", date="2026-01-10T12:00:00Z")
    epargner(connecte, compte["id"], "60.00", date="2026-01-15T12:00:00Z")
    encaisser(connecte, compte["id"], salaire["id"], "600.00", date="2026-02-01T12:00:00Z")
    depenser(connecte, compte["id"], alimentation["id"], "180.00", date="2026-02-10T12:00:00Z")

    r = connecte.get("/api/v1/rapports/annuel", params={"annee": 2026})
    assert r.status_code == 200, r.text
    corps = r.json()
    assert corps["annee"] == 2026
    assert len(corps["mois"]) == 12
    janvier = corps["mois"][0]
    assert janvier["mois"] == "2026-01"
    assert janvier["revenus"] == {"montant": "600.00", "devise": "USD"}
    assert janvier["depenses"] == {"montant": "120.00", "devise": "USD"}
    assert janvier["epargne"] == {"montant": "60.00", "devise": "USD"}
    assert janvier["solde"] == {"montant": "480.00", "devise": "USD"}
    assert janvier["taux_epargne"] == "10.00"
    assert corps["mois"][2]["revenus"] == {"montant": "0.00", "devise": "USD"}
    assert corps["totaux"]["revenus"] == {"montant": "1200.00", "devise": "USD"}
    assert corps["totaux"]["depenses"] == {"montant": "300.00", "devise": "USD"}
    assert corps["totaux"]["epargne"] == {"montant": "60.00", "devise": "USD"}
    assert corps["totaux"]["solde"] == {"montant": "900.00", "devise": "USD"}
    assert corps["totaux"]["taux_epargne"] == "5.00"
    assert corps["depenses_par_categorie"][0]["categorie"] == alimentation["nom"]
    assert corps["depenses_par_categorie"][0]["pourcentage"] == "100.00"
    assert corps["comparaison"]["periode_a"]["debut"] == "2025-01-01"
    assert corps["comparaison"]["revenus_a"] == {"montant": "0.00", "devise": "USD"}
    assert corps["comparaison"]["variation_revenus_pct"] is None


def test_var_epargne_et_ana01_pourcentage(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    alimentation, transport = categories(connecte)[:2]
    depenser(connecte, compte["id"], alimentation["id"], "45.00")
    depenser(connecte, compte["id"], transport["id"], "15.00")

    corps = connecte.get("/api/v1/analyses/depenses", params={
        "periode": "PERSONNALISEE", "debut": "2026-12-01", "fin": "2026-12-31",
    }).json()
    assert corps["lignes"][0]["groupe"] == "CATEGORIE"
    assert corps["lignes"][0]["libelle"] == alimentation["nom"]
    assert corps["lignes"][0]["pourcentage"] == "75.00"
    assert corps["lignes"][1]["pourcentage"] == "25.00"
