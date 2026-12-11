"""PRV-01 à PRV-11 : prévisions, récurrences, règlements partiels et états (CA-PV-01 à 06)."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.testclient import TestClient


def horloge(app: FastAPI, jour: int = 10, mois: int = 12) -> None:
    app.state.horloge = lambda: datetime(2026, mois, jour, 12, tzinfo=timezone.utc)


def compte(client: TestClient, nom: str = "Caisse", solde_usd: str = "1000.00", solde_cdf: str | None = None) -> dict:
    devises = [{"devise": "USD", "solde_initial": solde_usd}]
    if solde_cdf is not None:
        devises.append({"devise": "CDF", "solde_initial": solde_cdf})
    r = client.post("/api/v1/comptes", json={
        "nom": nom, "type_compte": "ESPECES", "devises": devises,
    })
    assert r.status_code == 201, r.text
    return r.json()


def categorie_logement(client: TestClient) -> dict:
    for c in client.get("/api/v1/categories", params={"sens": "DEPENSE"}).json():
        if c["nom"] == "Logement":
            return c
    raise AssertionError("catégorie Logement introuvable")


def solde_compte(client: TestClient, compte_id: int, devise: str = "USD") -> str:
    for d in client.get(f"/api/v1/comptes/{compte_id}").json()["devises"]:
        if d["devise"] == devise:
            return d["solde"]["montant"]
    raise AssertionError(f"devise {devise} non tenue")


def creer_prevision(client: TestClient, **surcharge) -> dict:
    corps = {
        "libelle": "Loyer", "montant": "50.00", "devise": "USD",
        "categorie_id": categorie_logement(client)["id"],
        "date_echeance": "2026-12-15",
    }
    corps.update(surcharge)
    r = client.post("/api/v1/previsions", json=corps)
    assert r.status_code == 201, r.text
    return r.json()


def test_ca_pv_01_creation_sans_effet_sur_les_soldes(connecte: TestClient, app: FastAPI) -> None:
    horloge(app)
    caisse = compte(connecte, solde_usd="200.00")
    prevision = creer_prevision(connecte)
    assert prevision["etat"] == "PREVUE"
    assert prevision["montant"] == {"montant": "50.00", "devise": "USD"}
    assert prevision["estimation"] is False
    assert prevision["montant_paye"] == {"montant": "0.00", "devise": "USD"}
    assert prevision["montant_restant"] == {"montant": "50.00", "devise": "USD"}
    assert solde_compte(connecte, caisse["id"]) == "200.00"
    mouvements = connecte.get(f"/api/v1/comptes/{caisse['id']}/mouvements").json()
    assert [m["nature"] for m in mouvements["elements"]] == ["OUVERTURE"]


def test_ca_pv_02_realisation_complete(connecte: TestClient, app: FastAPI) -> None:
    horloge(app)
    caisse = compte(connecte, solde_usd="200.00")
    prevision = creer_prevision(connecte)
    r = connecte.post(f"/api/v1/previsions/{prevision['id']}/realisation", json={
        "compte_id": caisse["id"], "montant_reel": "50.00", "devise": "USD", "nature": "NECESSAIRE",
    })
    assert r.status_code == 201, r.text
    corps = r.json()
    assert corps["operation"]["type_operation"] == "DEPENSE"
    assert corps["operation"]["montant"] == {"montant": "50.00", "devise": "USD"}
    assert corps["previsions"][0]["etat"] == "REALISEE"
    assert corps["previsions"][0]["montant_restant"] == {"montant": "0.00", "devise": "USD"}
    assert solde_compte(connecte, caisse["id"]) == "150.00"
    # Une seconde réalisation est refusée : pas de double comptage.
    r2 = connecte.post(f"/api/v1/previsions/{prevision['id']}/realisation", json={
        "compte_id": caisse["id"], "montant_reel": "50.00", "devise": "USD", "nature": "NECESSAIRE",
    })
    assert r2.status_code == 409 and r2.json()["code"] == "ETAT_INVALIDE"


def test_ca_pv_03_echeance_depasse_passe_en_retard_sans_depense(connecte: TestClient, app: FastAPI) -> None:
    horloge(app, jour=10)
    caisse = compte(connecte, solde_usd="200.00")
    prevision = creer_prevision(connecte, date_echeance="2026-12-01")
    r = connecte.post("/api/v1/previsions/mise-a-jour-etats")
    assert r.status_code == 200 and r.json()["mises_a_jour"] == 1
    relue = connecte.get(f"/api/v1/previsions/{prevision['id']}").json()
    assert relue["etat"] == "EN_RETARD"
    assert connecte.post("/api/v1/previsions/mise-a-jour-etats").json()["mises_a_jour"] == 0
    assert solde_compte(connecte, caisse["id"]) == "200.00"


def test_ca_pv_04_paiements_partiels_restant_et_cloture(connecte: TestClient, app: FastAPI) -> None:
    horloge(app)
    caisse = compte(connecte, solde_usd="500.00")
    prevision = creer_prevision(connecte, montant="100.00",
                                frais_prevus=[{"libelle": "Livraison", "montant": "5.00"}])
    r = connecte.post(f"/api/v1/previsions/{prevision['id']}/realisation", json={
        "compte_id": caisse["id"], "montant_reel": "60.00", "devise": "USD", "nature": "NECESSAIRE",
        "frais": [{"libelle": "Livraison", "montant_reel": "4.50"}],
    })
    assert r.status_code == 201, r.text
    apres_partiel = r.json()["previsions"][0]
    assert apres_partiel["etat"] == "PREVUE"
    assert apres_partiel["montant_paye"] == {"montant": "60.00", "devise": "USD"}
    assert apres_partiel["montant_restant"] == {"montant": "40.00", "devise": "USD"}
    frais = apres_partiel["frais_prevus"]
    assert frais[0]["montant_prevu"] == {"montant": "5.00", "devise": "USD"}
    assert frais[0]["montant_reel"] == {"montant": "4.50", "devise": "USD"}
    assert frais[0]["depense_id"] == r.json()["operation"]["id"]

    r2 = connecte.post(f"/api/v1/previsions/{prevision['id']}/realisation", json={
        "compte_id": caisse["id"], "montant_reel": "40.00", "devise": "USD", "nature": "NECESSAIRE",
    })
    assert r2.json()["previsions"][0]["etat"] == "REALISEE"
    assert solde_compte(connecte, caisse["id"]) == "400.00"


def test_paiement_partiel_puis_annulation_sans_effacer_le_reel(connecte: TestClient, app: FastAPI) -> None:
    horloge(app)
    caisse = compte(connecte, solde_usd="500.00")
    prevision = creer_prevision(connecte, montant="100.00")
    connecte.post(f"/api/v1/previsions/{prevision['id']}/realisation", json={
        "compte_id": caisse["id"], "montant_reel": "60.00", "devise": "USD", "nature": "NECESSAIRE",
    })
    r = connecte.post(f"/api/v1/previsions/{prevision['id']}/annulation",
                      json={"motif": "Abandon après paiement partiel"})
    assert r.status_code == 200, r.text
    assert r.json()["etat"] == "ANNULEE"
    # La dépense réelle de 60 USD reste enregistrée.
    assert solde_compte(connecte, caisse["id"]) == "440.00"


def test_depassement_suivi_sans_forcer_egalite(connecte: TestClient, app: FastAPI) -> None:
    horloge(app)
    caisse = compte(connecte)
    prevision = creer_prevision(connecte, montant="50.00")
    r = connecte.post(f"/api/v1/previsions/{prevision['id']}/realisation", json={
        "compte_id": caisse["id"], "montant_reel": "60.00", "devise": "USD", "nature": "UTILE",
    })
    vue = r.json()["previsions"][0]
    assert vue["etat"] == "REALISEE"
    assert vue["montant_restant"] == {"montant": "0.00", "devise": "USD"}
    assert vue["depassement"] == {"montant": "10.00", "devise": "USD"}


def test_ca_pv_05_recurrence_mensuelle_au_31_et_occurrences_idempotentes(connecte: TestClient, app: FastAPI) -> None:
    horloge(app, jour=2, mois=1)
    prevision = creer_prevision(connecte, montant="800.00", date_echeance="2026-01-31", recurrence={
        "frequence": "MENSUELLE", "jour_du_mois": 31, "regle_jour_absent": "DERNIER_JOUR",
        "date_debut": "2026-01-31",
    })
    assert prevision["date_theorique"] == "2026-01-31"
    assert prevision["recurrence"]["etat"] == "ACTIVE"
    r = connecte.get("/api/v1/previsions/occurrences", params={"du": "2026-01-01", "au": "2026-04-30"})
    assert r.status_code == 200, r.text
    dates = [p["date_theorique"] for p in r.json() if p["recurrence"] is not None]
    assert dates == ["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]
    # Réémission : aucun doublon (index unique), mêmes identifiants.
    r2 = connecte.get("/api/v1/previsions/occurrences", params={"du": "2026-01-01", "au": "2026-04-30"})
    assert [p["id"] for p in r2.json()] == [p["id"] for p in r.json()]


def test_recurrence_omission_et_jour_non_ouvre(connecte: TestClient, app: FastAPI) -> None:
    horloge(app, jour=1, mois=1)
    creer_prevision(connecte, libelle="Mois", montant="10.00", date_echeance="2026-01-31", recurrence={
        "frequence": "MENSUELLE", "jour_du_mois": 31, "regle_jour_absent": "OMISSION",
        "regle_jour_non_ouvre": "APRES", "date_debut": "2026-01-31",
    })
    r = connecte.get("/api/v1/previsions/occurrences", params={"du": "2026-01-01", "au": "2026-04-30"})
    dates = [p["date_theorique"] for p in r.json() if p["libelle"] == "Mois"]
    assert dates == ["2026-01-31", "2026-03-31"]

    # 15/11/2026 est un dimanche : la règle APRES donne le lundi 16, la théorique est conservée.
    creer_prevision(connecte, libelle="Mi-mois", montant="10.00", date_echeance="2026-11-15", recurrence={
        "frequence": "MENSUELLE", "jour_du_mois": 15, "regle_jour_non_ouvre": "APRES",
        "date_debut": "2026-11-15",
    })
    r = connecte.get("/api/v1/previsions/occurrences", params={"du": "2026-11-01", "au": "2026-11-30"})
    mi_mois = next(p for p in r.json() if p["libelle"] == "Mi-mois")
    assert mi_mois["date_theorique"] == "2026-11-15"
    assert mi_mois["date_ajustee"] == "2026-11-16"


def test_suspension_puis_reprise_d_une_recurrence(connecte: TestClient, app: FastAPI) -> None:
    horloge(app, jour=5, mois=1)
    prevision = creer_prevision(connecte, montant="10.00", date_echeance="2026-01-10", recurrence={
        "frequence": "MENSUELLE", "jour_du_mois": 10, "date_debut": "2026-01-10",
    })
    r = connecte.post(f"/api/v1/previsions/{prevision['id']}/suspension")
    assert r.status_code == 200 and r.json()["recurrence"]["etat"] == "SUSPENDUE"
    r = connecte.get("/api/v1/previsions/occurrences", params={"du": "2026-01-01", "au": "2026-03-31"})
    assert [p["date_theorique"] for p in r.json()] == ["2026-01-10"]
    # Suspension redondante refusée.
    assert connecte.post(f"/api/v1/previsions/{prevision['id']}/suspension").status_code == 409
    r = connecte.post(f"/api/v1/previsions/{prevision['id']}/reprise")
    assert r.json()["recurrence"]["etat"] == "ACTIVE"
    r = connecte.get("/api/v1/previsions/occurrences", params={"du": "2026-01-01", "au": "2026-03-31"})
    assert [p["date_theorique"] for p in r.json()] == ["2026-01-10", "2026-02-10", "2026-03-10"]


def test_modification_cette_occurrence_puis_les_suivantes(connecte: TestClient, app: FastAPI) -> None:
    horloge(app, jour=5, mois=1)
    creer_prevision(connecte, montant="100.00", date_echeance="2026-01-10", recurrence={
        "frequence": "MENSUELLE", "jour_du_mois": 10, "date_debut": "2026-01-10",
    })
    occurrences = connecte.get(
        "/api/v1/previsions/occurrences", params={"du": "2026-01-01", "au": "2026-03-31"}).json()
    fevrier = next(p for p in occurrences if p["date_theorique"] == "2026-02-10")
    mars = next(p for p in occurrences if p["date_theorique"] == "2026-03-10")

    r = connecte.patch(f"/api/v1/previsions/{fevrier['id']}", json={"montant": "120.00"})
    assert r.status_code == 200 and r.json()["montant"]["montant"] == "120.00"
    assert connecte.get(f"/api/v1/previsions/{mars['id']}").json()["montant"]["montant"] == "100.00"

    r = connecte.patch(f"/api/v1/previsions/{fevrier['id']}",
                       json={"montant": "130.00", "portee": "LES_SUIVANTES"})
    assert r.status_code == 200
    assert connecte.get(f"/api/v1/previsions/{mars['id']}").json()["montant"]["montant"] == "130.00"
    janvier = next(p for p in occurrences if p["date_theorique"] == "2026-01-10")
    assert connecte.get(f"/api/v1/previsions/{janvier['id']}").json()["montant"]["montant"] == "100.00"


def test_annulation_les_suivantes_arrete_la_recurrence(connecte: TestClient, app: FastAPI) -> None:
    horloge(app, jour=5, mois=1)
    creer_prevision(connecte, montant="100.00", date_echeance="2026-01-10", recurrence={
        "frequence": "MENSUELLE", "jour_du_mois": 10, "date_debut": "2026-01-10",
    })
    occurrences = connecte.get(
        "/api/v1/previsions/occurrences", params={"du": "2026-01-01", "au": "2026-03-31"}).json()
    fevrier = next(p for p in occurrences if p["date_theorique"] == "2026-02-10")
    r = connecte.post(f"/api/v1/previsions/{fevrier['id']}/annulation",
                      json={"motif": "Déménagement", "portee": "LES_SUIVANTES"})
    assert r.status_code == 200, r.text
    assert r.json()["recurrence"]["etat"] == "ANNULEE"
    relues = connecte.get("/api/v1/previsions/occurrences",
                          params={"du": "2026-01-01", "au": "2026-05-31"}).json()
    assert all(p["etat"] == "ANNULEE" for p in relues if p["date_theorique"] >= "2026-02-10")
    assert len([p for p in relues if p["date_theorique"] > "2026-03-10"]) == 0


def test_report_puis_retard_selon_la_date_reportee(connecte: TestClient, app: FastAPI) -> None:
    horloge(app, jour=10)
    prevision = creer_prevision(connecte, date_echeance="2026-12-05")
    # Un report dans le passé est refusé.
    assert connecte.post(f"/api/v1/previsions/{prevision['id']}/report",
                         json={"date_report": "2026-12-01"}).status_code == 422
    r = connecte.post(f"/api/v1/previsions/{prevision['id']}/report",
                      json={"date_report": "2026-12-20"})
    assert r.status_code == 200 and r.json()["etat"] == "REPORTEE"
    assert r.json()["date_report"] == "2026-12-20"
    assert r.json()["date_echeance"] == "2026-12-05"
    assert connecte.post("/api/v1/previsions/mise-a-jour-etats").json()["mises_a_jour"] == 0
    horloge(app, jour=21)
    # Le saut d'horloge dépasse le délai d'inactivité simulé : nouvelle connexion.
    assert connecte.post("/api/v1/auth/connexion", json={
        "nom_utilisateur": "emma", "mot_de_passe": "motdepasse-solide"}).status_code == 200
    assert connecte.post("/api/v1/previsions/mise-a-jour-etats").json()["mises_a_jour"] == 1
    assert connecte.get(f"/api/v1/previsions/{prevision['id']}").json()["etat"] == "EN_RETARD"


def test_ca_pv_06_estimation_et_paiement_en_autre_devise(connecte: TestClient, app: FastAPI) -> None:
    horloge(app)
    connecte.post("/api/v1/taux-change", json={"taux": "2800"})
    caisse = compte(connecte, solde_usd="0.00", solde_cdf="1000000")
    prevision = creer_prevision(connecte, montant="100.00", estimation=True)
    assert prevision["estimation"] is True
    r = connecte.post(f"/api/v1/previsions/{prevision['id']}/realisation", json={
        "compte_id": caisse["id"], "montant_reel": "280000", "devise": "CDF",
        "taux": "2800", "nature": "NECESSAIRE",
    })
    assert r.status_code == 201, r.text
    vue = r.json()["previsions"][0]
    assert vue["etat"] == "REALISEE"
    assert vue["montant_paye"] == {"montant": "100.00", "devise": "USD"}
    assert solde_compte(connecte, caisse["id"], "CDF") == "720000"


def test_liaison_manuelle_ope02_puis_paiement_ope05(connecte: TestClient, app: FastAPI) -> None:
    horloge(app)
    caisse = compte(connecte, solde_usd="500.00")
    prevision = creer_prevision(connecte, montant="80.00")
    r = connecte.post("/api/v1/depenses", json={
        "compte_id": caisse["id"], "montant": "80.00", "devise": "USD",
        "categorie_id": prevision["categorie_id"], "nature": "NECESSAIRE",
        "description": "Loyer partiel", "prevision_id": prevision["id"],
        "paiement_initial": {"montant": "30.00"},
    })
    assert r.status_code == 201, r.text
    depense_id = r.json()["operation"]["id"]
    vue = connecte.get(f"/api/v1/previsions/{prevision['id']}").json()
    assert vue["etat"] == "PREVUE"
    assert vue["montant_paye"] == {"montant": "30.00", "devise": "USD"}
    assert vue["montant_restant"] == {"montant": "50.00", "devise": "USD"}

    r = connecte.post(f"/api/v1/depenses/{depense_id}/paiements", json={
        "montant": "50.00", "devise": "USD",
    })
    assert r.status_code == 201, r.text
    vue = connecte.get(f"/api/v1/previsions/{prevision['id']}").json()
    assert vue["etat"] == "REALISEE" and vue["montant_restant"]["montant"] == "0.00"


def test_qualification_avec_prevision_met_a_jour_le_reste(connecte: TestClient, app: FastAPI) -> None:
    horloge(app)
    caisse = compte(connecte, solde_usd="500.00")
    prevision = creer_prevision(connecte, montant="80.00")
    inconnue = connecte.post("/api/v1/operations/a-qualifier", json={
        "compte_id": caisse["id"], "sens": "SORTIE", "montant": "80.00", "devise": "USD",
        "description": "Loyer",
    })
    assert inconnue.status_code == 201, inconnue.text
    r = connecte.post(f"/api/v1/operations/{inconnue.json()['operation']['id']}/qualification", json={
        "type_operation": "DEPENSE", "categorie_id": prevision["categorie_id"],
        "nature": "NECESSAIRE", "prevision_id": prevision["id"],
    })
    assert r.status_code == 200, r.text
    vue = connecte.get(f"/api/v1/previsions/{prevision['id']}").json()
    assert vue["etat"] == "REALISEE" and vue["montant_paye"]["montant"] == "80.00"


def test_refus_et_validations(connecte: TestClient, app: FastAPI) -> None:
    horloge(app)
    caisse = compte(connecte, solde_usd="10.00")
    prevision = creer_prevision(connecte, montant="50.00")
    # Fonds insuffisants : aucune dépense, prévision inchangée, refus historisé.
    r = connecte.post(f"/api/v1/previsions/{prevision['id']}/realisation", json={
        "compte_id": caisse["id"], "montant_reel": "50.00", "devise": "USD", "nature": "NECESSAIRE",
    })
    assert r.status_code == 422 and r.json()["code"] == "FONDS_INSUFFISANTS"
    assert connecte.get(f"/api/v1/previsions/{prevision['id']}").json()["montant_paye"]["montant"] == "0.00"
    # Fenêtre PRV-10 trop grande.
    assert connecte.get("/api/v1/previsions/occurrences",
                        params={"du": "2026-01-01", "au": "2027-06-01"}).status_code == 422
    # Catégorie de revenu refusée pour une prévision de dépense.
    revenu = next(c for c in connecte.get("/api/v1/categories", params={"sens": "REVENU"}).json())
    r = connecte.post("/api/v1/previsions", json={
        "libelle": "X", "montant": "1.00", "devise": "USD",
        "categorie_id": revenu["id"], "date_echeance": "2026-12-20",
    })
    assert r.status_code == 422
    # date_fin avant date_debut refusée.
    r = connecte.post("/api/v1/previsions", json={
        "libelle": "X", "montant": "1.00", "devise": "USD",
        "categorie_id": prevision["categorie_id"], "date_echeance": "2026-12-20",
        "recurrence": {"frequence": "MENSUELLE", "date_debut": "2026-12-20", "date_fin": "2026-01-01"},
    })
    assert r.status_code == 422
    assert connecte.get("/api/v1/previsions/999999").status_code == 404
    # Suspension d'une prévision sans récurrence.
    assert connecte.post(f"/api/v1/previsions/{prevision['id']}/suspension").status_code == 409


def test_idempotence_realisation(connecte: TestClient, app: FastAPI) -> None:
    horloge(app)
    caisse = compte(connecte)
    prevision = creer_prevision(connecte)
    corps = {"compte_id": caisse["id"], "montant_reel": "20.00", "devise": "USD", "nature": "UTILE"}
    r1 = connecte.post(f"/api/v1/previsions/{prevision['id']}/realisation", json=corps,
                       headers={"Idempotency-Key": "prv-09-test"})
    r2 = connecte.post(f"/api/v1/previsions/{prevision['id']}/realisation", json=corps,
                       headers={"Idempotency-Key": "prv-09-test"})
    assert r1.status_code == 201 and r2.status_code == 201
    assert r1.json()["operation"]["id"] == r2.json()["operation"]["id"]
    vue = connecte.get(f"/api/v1/previsions/{prevision['id']}").json()
    assert vue["montant_paye"] == {"montant": "20.00", "devise": "USD"}


def test_liste_filtres_et_pagination(connecte: TestClient, app: FastAPI) -> None:
    horloge(app, jour=1)
    creer_prevision(connecte, libelle="A", date_echeance="2026-12-05")
    b = creer_prevision(connecte, libelle="B", date_echeance="2026-12-12")
    creer_prevision(connecte, libelle="C", date_echeance="2027-01-05")
    connecte.post(f"/api/v1/previsions/{b['id']}/annulation", json={})

    r = connecte.get("/api/v1/previsions", params={"etat": "ANNULEE"}).json()
    assert [p["libelle"] for p in r["elements"]] == ["B"]
    r = connecte.get("/api/v1/previsions", params={"du": "2026-12-01", "au": "2026-12-31"}).json()
    assert [p["libelle"] for p in r["elements"]] == ["A", "B"]
    r = connecte.get("/api/v1/previsions", params={"limite": 2}).json()
    assert len(r["elements"]) == 2 and r["curseur_suivant"]
    r2 = connecte.get("/api/v1/previsions",
                      params={"limite": 2, "curseur": r["curseur_suivant"]}).json()
    assert [p["libelle"] for p in r2["elements"]] == ["C"]


def test_planificateur_au_demarrage_et_tableau_de_bord(connecte: TestClient, app: FastAPI) -> None:
    horloge(app, jour=10)
    prevision = creer_prevision(connecte, date_echeance="2026-12-01")
    # L'ouverture du tableau de bord exécute PRV-11 (S-06).
    assert connecte.get("/api/v1/tableau-de-bord").status_code == 200
    assert connecte.get(f"/api/v1/previsions/{prevision['id']}").json()["etat"] == "EN_RETARD"
