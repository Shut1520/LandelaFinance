"""OPE-06, OPE-08, OPE-09, OPE-11, OPE-12 : paiements, « À qualifier », doublons."""
from __future__ import annotations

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


def solde(client: TestClient, compte_id: int, devise: str = "USD") -> str:
    r = client.get(f"/api/v1/comptes/{compte_id}")
    assert r.status_code == 200, r.text
    ligne = next(d for d in r.json()["devises"] if d["devise"] == devise)
    return ligne["solde"]["montant"]


def depense(connecte: TestClient, compte_id: int, montant: str, categorie_id: int,
            description: str = "Courses", confirmer_doublon: bool = False) -> dict:
    corps = {
        "compte_id": compte_id, "montant": montant, "devise": "USD",
        "categorie_id": categorie_id, "nature": "NECESSAIRE", "description": description,
    }
    if confirmer_doublon:
        corps["confirmer_doublon"] = True
    r = connecte.post("/api/v1/depenses", json=corps)
    assert r.status_code == 201, r.text
    return r.json()["operation"]


# ---------- OPE-06 ----------

def test_paiements_dune_depense(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="100.00")
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")
    operation = depense(connecte, portefeuille["id"], "40.00", alimentation)

    r = connecte.get(f"/api/v1/depenses/{operation['id']}/paiements")
    assert r.status_code == 200, r.text
    paiements = r.json()
    assert len(paiements) == 1
    assert paiements[0]["depense_id"] == operation["id"]
    assert paiements[0]["montant"] == {"montant": "40.00", "devise": "USD"}


def test_paiements_refuses_hors_depense(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="100.00")
    salaire = categorie(connecte, "REVENU", "Salaire")
    revenu = connecte.post("/api/v1/revenus", json={
        "compte_id": portefeuille["id"], "montant": "10.00", "devise": "USD",
        "categorie_id": salaire, "nature": "REGULIER",
    })
    assert revenu.status_code == 201, revenu.text

    assert connecte.get(f"/api/v1/depenses/{revenu.json()['operation']['id']}/paiements").status_code == 404
    assert connecte.get("/api/v1/depenses/9999/paiements").status_code == 404


# ---------- OPE-08 / OPE-09 ----------

def test_a_qualifier_entree_modifie_le_solde(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="100.00")

    r = connecte.post("/api/v1/operations/a-qualifier", headers={"Idempotency-Key": "aq-1"}, json={
        "compte_id": portefeuille["id"], "sens": "ENTREE", "montant": "25.00", "devise": "USD",
        "description": "Virement reçu à identifier",
    })
    assert r.status_code == 201, r.text
    operation = r.json()["operation"]
    assert operation["type_operation"] == "A_QUALIFIER"
    assert operation["compte_id"] == portefeuille["id"]
    assert solde(connecte, portefeuille["id"]) == "125.00"

    # Même clé, même corps : pas de double enregistrement.
    relance = connecte.post("/api/v1/operations/a-qualifier", headers={"Idempotency-Key": "aq-1"}, json={
        "compte_id": portefeuille["id"], "sens": "ENTREE", "montant": "25.00", "devise": "USD",
        "description": "Virement reçu à identifier",
    })
    assert relance.status_code == 201
    assert relance.json()["operation"]["id"] == operation["id"]
    assert solde(connecte, portefeuille["id"]) == "125.00"

    liste = connecte.get("/api/v1/operations", params={"type_operation": "A_QUALIFIER"})
    assert liste.status_code == 200, liste.text
    types = {e["type_operation"] for e in liste.json()["elements"]}
    assert types == {"A_QUALIFIER"}


def test_a_qualifier_refus_sans_fonds_et_devise(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="20.00")

    r = connecte.post("/api/v1/operations/a-qualifier", json={
        "compte_id": portefeuille["id"], "sens": "SORTIE", "montant": "25.00", "devise": "USD",
    })
    assert r.status_code == 422
    assert r.json()["code"] == "FONDS_INSUFFISANTS"
    assert solde(connecte, portefeuille["id"]) == "20.00"

    devise = connecte.post("/api/v1/operations/a-qualifier", json={
        "compte_id": portefeuille["id"], "sens": "ENTREE", "montant": "5.00", "devise": "CDF",
    })
    assert devise.status_code == 422
    assert devise.json()["code"] == "DEVISE_NON_TENUE"


def test_a_qualifier_liste_paginee(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="100.00")
    for sens, montant in (("ENTREE", "10.00"), ("SORTIE", "5.00"), ("ENTREE", "7.00")):
        r = connecte.post("/api/v1/operations/a-qualifier", json={
            "compte_id": portefeuille["id"], "sens": sens, "montant": montant, "devise": "USD",
        })
        assert r.status_code == 201, r.text

    premiere = connecte.get("/api/v1/operations/a-qualifier", params={"limite": 2})
    assert premiere.status_code == 200, premiere.text
    corps = premiere.json()
    assert len(corps["elements"]) == 2
    assert corps["curseur_suivant"]
    assert {e["sens"] for e in corps["elements"]} <= {"ENTREE", "SORTIE"}

    deuxieme = connecte.get("/api/v1/operations/a-qualifier",
                             params={"limite": 2, "curseur": corps["curseur_suivant"]})
    assert deuxieme.status_code == 200, deuxieme.text
    assert len(deuxieme.json()["elements"]) == 1
    assert deuxieme.json()["curseur_suivant"] is None


# ---------- OPE-11 / OPE-12 ----------

def doublon_paires(connecte: TestClient) -> list[tuple[int, int]]:
    r = connecte.get("/api/v1/doublons-potentiels")
    assert r.status_code == 200, r.text
    return [(d["operation_a"]["id"], d["operation_b"]["id"]) for d in r.json()]


def test_doublon_legitime_nest_plus_signale(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="1000.00")
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")
    a = depense(connecte, portefeuille["id"], "10.00", alimentation)
    b = depense(connecte, portefeuille["id"], "10.00", alimentation, confirmer_doublon=True)

    assert (a["id"], b["id"]) in doublon_paires(connecte)

    r = connecte.post("/api/v1/doublons-potentiels/decision", json={
        "operation_a_id": a["id"], "operation_b_id": b["id"], "decision": "LEGITIME",
    })
    assert r.status_code == 200, r.text
    assert r.json()["decision"] == "LEGITIME"
    assert (a["id"], b["id"]) not in doublon_paires(connecte)

    # Rejouer la même décision : même résultat. En changer : refusé.
    relance = connecte.post("/api/v1/doublons-potentiels/decision", json={
        "operation_a_id": b["id"], "operation_b_id": a["id"], "decision": "LEGITIME",
    })
    assert relance.status_code == 200
    assert relance.json()["decision"] == "LEGITIME"

    autre = connecte.post("/api/v1/doublons-potentiels/decision", json={
        "operation_a_id": a["id"], "operation_b_id": b["id"], "decision": "FUSIONNEE",
    })
    assert autre.status_code == 422
    assert solde(connecte, portefeuille["id"]) == "980.00"


def test_doublon_fusionnee_annule_la_copie(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="1000.00")
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")
    a = depense(connecte, portefeuille["id"], "10.00", alimentation)
    b = depense(connecte, portefeuille["id"], "10.00", alimentation, confirmer_doublon=True)

    r = connecte.post("/api/v1/doublons-potentiels/decision", json={
        "operation_a_id": a["id"], "operation_b_id": b["id"], "decision": "FUSIONNEE",
    })
    assert r.status_code == 200, r.text
    corps = r.json()
    assert corps["decision"] == "FUSIONNEE"
    assert corps["operation_a"]["id"] == a["id"]
    assert corps["operation_a"]["statut"] == "ACTIVE"
    assert corps["operation_a"]["montant"] == {"montant": "10.00", "devise": "USD"}
    assert corps["operation_b"]["id"] == b["id"]
    assert corps["operation_b"]["statut"] == "ANNULEE"
    assert "Doublon" in corps["operation_b"]["motif_annulation"]

    # Une seule dépense compte désormais dans le solde.
    assert solde(connecte, portefeuille["id"]) == "990.00"
    assert (a["id"], b["id"]) not in doublon_paires(connecte)


def test_doublon_annulee_refusee(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="1000.00")
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")
    a = depense(connecte, portefeuille["id"], "10.00", alimentation)
    b = depense(connecte, portefeuille["id"], "10.00", alimentation, confirmer_doublon=True)

    annulation = connecte.post(f"/api/v1/operations/{b['id']}/annulation", json={
        "motif": "Saisie en double vérifiée", "confirmation": True,
    })
    assert annulation.status_code == 200, annulation.text

    decision = connecte.post("/api/v1/doublons-potentiels/decision", json={
        "operation_a_id": a["id"], "operation_b_id": b["id"], "decision": "FUSIONNEE",
    })
    assert decision.status_code == 409
    assert decision.json()["code"] == "OPERATION_ANNULEE"


def test_pas_de_doublon_si_montants_ou_comptes_differents(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="1000.00")
    autre_compte = compte(connecte, "Autre poche", solde="1000.00")
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")

    a = depense(connecte, portefeuille["id"], "10.00", alimentation)
    b = depense(connecte, portefeuille["id"], "11.00", alimentation)
    c = depense(connecte, autre_compte["id"], "10.00", alimentation)

    paires = doublon_paires(connecte)
    assert (a["id"], b["id"]) not in paires
    assert (min(a["id"], c["id"]), max(a["id"], c["id"])) not in paires


# ---------- OPE-02 paiement initial / OPE-05 paiements partiels ----------

def compte_multi(connecte: TestClient, nom: str, devises: list[tuple[str, str]]) -> dict:
    r = connecte.post("/api/v1/comptes", json={
        "nom": nom, "type_compte": "ESPECES",
        "devises": [{"devise": d, "solde_initial": m} for d, m in devises],
    })
    assert r.status_code == 201, r.text
    return r.json()


def solde_devise(connecte: TestClient, compte_id: int, devise: str) -> str:
    return solde(connecte, compte_id, devise)


def fixer_taux(connecte: TestClient, taux: str = "2000") -> None:
    # CI-05 : aucune conversion avant la première fixation du taux de la paire.
    r = connecte.post("/api/v1/taux-change", json={"taux": taux})
    assert r.status_code == 201, r.text


def test_depense_paiement_initial_partiel_puis_complement(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="200.00")
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")

    creation = connecte.post("/api/v1/depenses", json={
        "compte_id": portefeuille["id"], "montant": "100.00", "devise": "USD",
        "categorie_id": alimentation, "nature": "NECESSAIRE", "description": "Meuble",
        "paiement_initial": {"montant": "60.00"},
    })
    assert creation.status_code == 201, creation.text
    corps = creation.json()
    operation = corps["operation"]
    assert corps["restant_a_payer"] == {"montant": "40.00", "devise": "USD"}
    assert len(corps["paiements"]) == 1
    assert corps["paiements"][0]["montant"] == {"montant": "60.00", "devise": "USD"}
    # Seul le paiement initial est débité à la création.
    assert solde_devise(connecte, portefeuille["id"], "USD") == "140.00"

    paiement = connecte.post(f"/api/v1/depenses/{operation['id']}/paiements",
                             headers={"Idempotency-Key": "pay-1"},
                             json={"montant": "40.00", "devise": "USD"})
    assert paiement.status_code == 201, paiement.text
    assert paiement.json()["montant"] == {"montant": "40.00", "devise": "USD"}
    assert paiement.json()["montant_paye"] == {"montant": "40.00", "devise": "USD"}
    assert solde_devise(connecte, portefeuille["id"], "USD") == "100.00"

    detail = connecte.get(f"/api/v1/operations/{operation['id']}").json()
    assert detail["restant_a_payer"] == {"montant": "0.00", "devise": "USD"}
    assert len(detail["paiements"]) == 2

    # Rejeu idempotent : même paiement, pas de double débit.
    relance = connecte.post(f"/api/v1/depenses/{operation['id']}/paiements",
                            headers={"Idempotency-Key": "pay-1"},
                            json={"montant": "40.00", "devise": "USD"})
    assert relance.status_code == 201
    assert relance.json()["id"] == paiement.json()["id"]
    assert solde_devise(connecte, portefeuille["id"], "USD") == "100.00"

    # Dépassement du montant de la dépense : refusé, aucune écriture.
    exces = connecte.post(f"/api/v1/depenses/{operation['id']}/paiements",
                          json={"montant": "1.00", "devise": "USD"})
    assert exces.status_code == 422
    assert exces.json()["code"] == "EXCEDENT_PAIEMENT"
    assert solde_devise(connecte, portefeuille["id"], "USD") == "100.00"


def test_paiement_initial_depasse_refuse(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="500.00")
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")
    refus = connecte.post("/api/v1/depenses", json={
        "compte_id": portefeuille["id"], "montant": "50.00", "devise": "USD",
        "categorie_id": alimentation, "nature": "NECESSAIRE",
        "paiement_initial": {"montant": "60.00"},
    })
    assert refus.status_code == 422
    assert refus.json()["code"] == "EXCEDENT_PAIEMENT"
    assert refus.json()["details"]["restant"] == {"montant": "50.00", "devise": "USD"}
    assert solde_devise(connecte, portefeuille["id"], "USD") == "500.00"


def test_paiements_partiels_multi_devises(connecte: TestClient) -> None:
    # CA-TR-10 : dépense 100 USD, 60 USD puis 40 000 CDF (taux 2 000), restant 20 USD.
    fixer_taux(connecte)
    portefeuille = compte_multi(connecte, "Portefeuille", [("USD", "100.00"), ("CDF", "200000")])
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")
    creation = connecte.post("/api/v1/depenses", json={
        "compte_id": portefeuille["id"], "montant": "100.00", "devise": "USD",
        "categorie_id": alimentation, "nature": "NECESSAIRE", "description": "Meuble",
        "paiement_initial": {"montant": "60.00", "devise": "USD"},
    })
    assert creation.status_code == 201, creation.text
    operation_id = creation.json()["operation"]["id"]

    paiement = connecte.post(f"/api/v1/depenses/{operation_id}/paiements", json={
        "montant": "40000", "devise": "CDF", "taux": "2000",
    })
    assert paiement.status_code == 201, paiement.text
    corps = paiement.json()
    assert corps["montant"] == {"montant": "20.00", "devise": "USD"}
    assert corps["montant_paye"] == {"montant": "40000", "devise": "CDF"}
    assert corps["conversion"]["taux"] == "2000.0000"
    assert corps["conversion"]["origine_taux"] == "PONCTUEL"
    assert len(corps["allocations"]) >= 1

    assert solde_devise(connecte, portefeuille["id"], "USD") == "40.00"
    assert solde_devise(connecte, portefeuille["id"], "CDF") == "160000"
    detail = connecte.get(f"/api/v1/operations/{operation_id}").json()
    assert detail["restant_a_payer"] == {"montant": "20.00", "devise": "USD"}


def test_paiement_sans_fonds_refuse(connecte: TestClient) -> None:
    fixer_taux(connecte)
    portefeuille = compte_multi(connecte, "Portefeuille", [("USD", "100.00"), ("CDF", "10000")])
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")
    operation = depense(connecte, portefeuille["id"], "100.00", alimentation,
                        description="Achat complet")
    # La dépense est déjà réglée en totalité : tout paiement supplémentaire
    # est un dépassement, vérifié après le contrôle des fonds dans la devise.
    refus = connecte.post(f"/api/v1/depenses/{operation['id']}/paiements",
                          json={"montant": "5000", "devise": "CDF"})
    assert refus.status_code == 422


# ---------- OPE-07 : remboursement de dépense ----------

def test_remboursement_depense_reduit_la_nette(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="200.00")
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")
    operation = depense(connecte, portefeuille["id"], "100.00", alimentation)

    remboursement = connecte.post(f"/api/v1/depenses/{operation['id']}/remboursements",
                                  headers={"Idempotency-Key": "remb-1"},
                                  json={"compte_id": portefeuille["id"], "montant": "30.00", "devise": "USD"})
    assert remboursement.status_code == 201, remboursement.text
    assert remboursement.json()["operation"]["type_operation"] == "REMBOURSEMENT_DEPENSE"
    assert solde_devise(connecte, portefeuille["id"], "USD") == "130.00"

    detail = connecte.get(f"/api/v1/operations/{operation['id']}").json()
    assert detail["depense_nette"] == {"montant": "70.00", "devise": "USD"}
    assert len(detail["remboursements"]) == 1
    assert detail["remboursements"][0]["montant_applique"] == {"montant": "30.00", "devise": "USD"}

    # Excédent refusé par défaut, avec restant et excédent détaillés.
    exces = connecte.post(f"/api/v1/depenses/{operation['id']}/remboursements", json={
        "compte_id": portefeuille["id"], "montant": "80.00", "devise": "USD",
    })
    assert exces.status_code == 422
    assert exces.json()["code"] == "EXCEDENT_REMBOURSEMENT"
    assert exces.json()["details"]["restant_remboursable"] == {"montant": "70.00", "devise": "USD"}
    assert exces.json()["details"]["excedent"] == {"montant": "10.00", "devise": "USD"}
    assert solde_devise(connecte, portefeuille["id"], "USD") == "130.00"


def test_remboursement_depense_excedent_qualifie(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="200.00")
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")
    operation = depense(connecte, portefeuille["id"], "100.00", alimentation)

    remboursement = connecte.post(f"/api/v1/depenses/{operation['id']}/remboursements", json={
        "compte_id": portefeuille["id"], "montant": "130.00", "devise": "USD", "excedent": "QUALIFIER",
    })
    assert remboursement.status_code == 201, remboursement.text
    corps = remboursement.json()
    assert corps["operation"]["type_operation"] == "REMBOURSEMENT_DEPENSE"
    types_liens = {lien["type_lien"] for lien in corps["liens"]}
    assert "EXCEDENT_DE" in types_liens
    # 100 appliqués à la dépense + 30 en attente de qualification = 130 reçus.
    assert solde_devise(connecte, portefeuille["id"], "USD") == "230.00"

    detail = connecte.get(f"/api/v1/operations/{operation['id']}").json()
    assert detail["depense_nette"] == {"montant": "0.00", "devise": "USD"}

    attente = connecte.get("/api/v1/operations/a-qualifier").json()
    assert any(e["montant"] == {"montant": "30.00", "devise": "USD"} for e in attente["elements"])


def test_remboursement_autre_devise_converti(connecte: TestClient) -> None:
    fixer_taux(connecte)
    portefeuille = compte_multi(connecte, "Portefeuille", [("USD", "200.00"), ("CDF", "0")])
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")
    operation = depense(connecte, portefeuille["id"], "100.00", alimentation)

    remboursement = connecte.post(f"/api/v1/depenses/{operation['id']}/remboursements", json={
        "compte_id": portefeuille["id"], "montant": "60000", "devise": "CDF", "taux": "2000",
    })
    assert remboursement.status_code == 201, remboursement.text
    detail = connecte.get(f"/api/v1/operations/{operation['id']}").json()
    assert detail["depense_nette"] == {"montant": "70.00", "devise": "USD"}
    assert detail["remboursements"][0]["montant"] == {"montant": "60000", "devise": "CDF"}
    assert detail["remboursements"][0]["montant_applique"] == {"montant": "30.00", "devise": "USD"}
    assert detail["remboursements"][0]["conversion"]["taux"] == "2000.0000"
    assert solde_devise(connecte, portefeuille["id"], "CDF") == "60000"


# ---------- OPE-10 : qualification ----------

def a_qualifier(connecte: TestClient, compte_id: int, sens: str, montant: str,
                description: str = "À identifier") -> dict:
    r = connecte.post("/api/v1/operations/a-qualifier", json={
        "compte_id": compte_id, "sens": sens, "montant": montant, "devise": "USD",
        "description": description,
    })
    assert r.status_code == 201, r.text
    return r.json()["operation"]


def test_qualification_revenu_puis_depense(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="100.00")
    salaire = categorie(connecte, "REVENU", "Salaire")
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")

    entree = a_qualifier(connecte, portefeuille["id"], "ENTREE", "25.00")
    assert solde_devise(connecte, portefeuille["id"], "USD") == "125.00"
    qualifiee = connecte.post(f"/api/v1/operations/{entree['id']}/qualification", json={
        "type_operation": "REVENU", "categorie_id": salaire, "nature": "REGULIER",
    })
    assert qualifiee.status_code == 200, qualifiee.text
    assert qualifiee.json()["operation"]["type_operation"] == "REVENU"
    # Le solde ne bouge pas une seconde fois.
    assert solde_devise(connecte, portefeuille["id"], "USD") == "125.00"

    sortie = a_qualifier(connecte, portefeuille["id"], "SORTIE", "10.00", "Courses inconnues")
    assert solde_devise(connecte, portefeuille["id"], "USD") == "115.00"
    qualifiee = connecte.post(f"/api/v1/operations/{sortie['id']}/qualification", json={
        "type_operation": "DEPENSE", "categorie_id": alimentation, "nature": "UTILE",
    })
    assert qualifiee.status_code == 200, qualifiee.text
    corps = qualifiee.json()
    assert corps["operation"]["type_operation"] == "DEPENSE"
    assert corps["restant_a_payer"] == {"montant": "0.00", "devise": "USD"}
    assert len(corps["paiements"]) == 1
    assert solde_devise(connecte, portefeuille["id"], "USD") == "115.00"

    liste = connecte.get("/api/v1/operations/a-qualifier").json()
    assert liste["elements"] == []


def test_qualification_transfert_cree_la_contrepartie(connecte: TestClient) -> None:
    source = compte(connecte, "Source", solde="100.00")
    destination = compte(connecte, "Destination", solde="10.00")
    inconnue = a_qualifier(connecte, source["id"], "SORTIE", "40.00", "Virement à identifier")
    assert solde_devise(connecte, source["id"], "USD") == "60.00"

    qualifiee = connecte.post(f"/api/v1/operations/{inconnue['id']}/qualification", json={
        "type_operation": "TRANSFERT", "compte_contrepartie_id": destination["id"],
    })
    assert qualifiee.status_code == 200, qualifiee.text
    corps = qualifiee.json()
    assert corps["operation"]["type_operation"] == "TRANSFERT"
    assert {m["montant"]["montant"] for m in corps["mouvements"]} == {"-40.00", "40.00"}
    assert solde_devise(connecte, source["id"], "USD") == "60.00"
    assert solde_devise(connecte, destination["id"], "USD") == "50.00"


def test_qualification_remboursement_creance(connecte: TestClient) -> None:
    # CA-AQ-02 : qualification en remboursement de créance, solde inchangé.
    mobile = compte(connecte, "Mobile USD", solde="200.00")
    tiers = connecte.post("/api/v1/tiers", json={"nom": "Marie", "type_tiers": "PERSONNE"})
    assert tiers.status_code == 201, tiers.text
    creance = connecte.post("/api/v1/creances", json={
        "tiers_id": tiers.json()["id"], "montant": "100.00", "devise": "USD",
        "compte_id": mobile["id"],
    })
    assert creance.status_code == 201, creance.text
    creance_id = creance.json()["id"]

    inconnue = a_qualifier(connecte, mobile["id"], "ENTREE", "25.00", "Remboursement de Marie")
    solde_avant = solde_devise(connecte, mobile["id"], "USD")
    qualifiee = connecte.post(f"/api/v1/operations/{inconnue['id']}/qualification", json={
        "type_operation": "REMBOURSEMENT_ENGAGEMENT", "engagement_id": creance_id,
    })
    assert qualifiee.status_code == 200, qualifiee.text
    assert qualifiee.json()["operation"]["type_operation"] == "REMBOURSEMENT_ENGAGEMENT"
    assert solde_devise(connecte, mobile["id"], "USD") == solde_avant
    cree = connecte.get(f"/api/v1/creances/{creance_id}").json()
    assert cree["restant"] == {"montant": "75.00", "devise": "USD"}


def test_qualification_engagement_initial_cree_la_dette(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="0.00")
    tiers = connecte.post("/api/v1/tiers", json={"nom": "Banque", "type_tiers": "ORGANISATION"})
    assert tiers.status_code == 201, tiers.text
    inconnue = a_qualifier(connecte, portefeuille["id"], "ENTREE", "500.00", "Prêt reçu")
    qualifiee = connecte.post(f"/api/v1/operations/{inconnue['id']}/qualification", json={
        "type_operation": "ENGAGEMENT_INITIAL", "tiers_id": tiers.json()["id"],
    })
    assert qualifiee.status_code == 200, qualifiee.text
    assert qualifiee.json()["operation"]["type_operation"] == "ENGAGEMENT_INITIAL"
    dettes = connecte.get("/api/v1/dettes").json()
    assert any(d["sens"] == "DETTE" and d["restant"] == {"montant": "500.00", "devise": "USD"}
               for d in dettes["elements"])


def test_qualification_refusee_si_incoherente(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="100.00")
    salaire = categorie(connecte, "REVENU", "Salaire")
    sortie = a_qualifier(connecte, portefeuille["id"], "SORTIE", "10.00", "Sortie inconnue")

    # Un revenu est une entrée : refusé sur une sortie.
    refus = connecte.post(f"/api/v1/operations/{sortie['id']}/qualification", json={
        "type_operation": "REVENU", "categorie_id": salaire, "nature": "REGULIER",
    })
    assert refus.status_code == 422

    # Catégorie manquante pour une dépense.
    refus = connecte.post(f"/api/v1/operations/{sortie['id']}/qualification", json={
        "type_operation": "DEPENSE", "nature": "UTILE",
    })
    assert refus.status_code == 422

    # Champ non applicable au type choisi.
    refus = connecte.post(f"/api/v1/operations/{sortie['id']}/qualification", json={
        "type_operation": "DEPENSE", "categorie_id": categorie(connecte, "DEPENSE", "Alimentation"),
        "nature": "UTILE", "depense_id": 1,
    })
    assert refus.status_code == 422

    # Déjà qualifiée : refusé en conflit.
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")
    ok = connecte.post(f"/api/v1/operations/{sortie['id']}/qualification", json={
        "type_operation": "DEPENSE", "categorie_id": alimentation, "nature": "UTILE",
    })
    assert ok.status_code == 200, ok.text
    rejeu = connecte.post(f"/api/v1/operations/{sortie['id']}/qualification", json={
        "type_operation": "DEPENSE", "categorie_id": alimentation, "nature": "UTILE",
    })
    assert rejeu.status_code == 409
    assert rejeu.json()["code"] == "ETAT_INVALIDE"


# ---------- OPE-11/12 : similarité et report de champs ----------

def test_saisie_doublon_signale_puis_confirme(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="1000.00")
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")
    depense(connecte, portefeuille["id"], "10.00", alimentation, description="Courses ")

    signale = connecte.post("/api/v1/depenses", json={
        "compte_id": portefeuille["id"], "montant": "10.00", "devise": "USD",
        "categorie_id": alimentation, "nature": "NECESSAIRE", "description": "courses",
    })
    assert signale.status_code == 409
    assert signale.json()["code"] == "DOUBLON_POTENTIEL"
    assert signale.json()["details"]["operation_existante"]
    assert signale.json()["details"]["description_similaire"] is True

    confirme = connecte.post("/api/v1/depenses", json={
        "compte_id": portefeuille["id"], "montant": "10.00", "devise": "USD",
        "categorie_id": alimentation, "nature": "NECESSAIRE", "description": "courses",
        "confirmer_doublon": True,
    })
    assert confirme.status_code == 201, confirme.text


def test_doublon_liste_indique_la_description_similaire(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="1000.00")
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")
    a = depense(connecte, portefeuille["id"], "10.00", alimentation, description="Courses supermarché")
    b = depense(connecte, portefeuille["id"], "10.00", alimentation,
                description="courses supermarche!", confirmer_doublon=True)
    r = connecte.get("/api/v1/doublons-potentiels")
    assert r.status_code == 200, r.text
    paire = next(d for d in r.json()
                 if {d["operation_a"]["id"], d["operation_b"]["id"]} == {a["id"], b["id"]})
    assert paire["description_similaire"] is True


def test_fusion_avec_report_de_champs(connecte: TestClient) -> None:
    portefeuille = compte(connecte, "Portefeuille", solde="1000.00")
    alimentation = categorie(connecte, "DEPENSE", "Alimentation")
    transport = categorie(connecte, "DEPENSE", "Transport")
    a = depense(connecte, portefeuille["id"], "10.00", alimentation, description="Trajet")
    copie = connecte.post("/api/v1/depenses", json={
        "compte_id": portefeuille["id"], "montant": "10.00", "devise": "USD",
        "categorie_id": transport, "nature": "UTILE", "description": "Trajet en taxi",
        "note": "Facture 123", "confirmer_doublon": True,
    })
    assert copie.status_code == 201, copie.text
    b_id = copie.json()["operation"]["id"]
    paires = connecte.get("/api/v1/doublons-potentiels")
    assert paires.status_code == 200, paires.text
    paire = next(p for p in paires.json()
                 if p["operation_a"]["id"] == a["id"] and p["operation_b"]["id"] == b_id)
    assert paire["operation_a"]["note"] is None
    assert paire["operation_b"]["note"] == "Facture 123"

    # LEGITIME avec des champs à reporter : refusé.
    refus = connecte.post("/api/v1/doublons-potentiels/decision", json={
        "operation_a_id": a["id"], "operation_b_id": b_id, "decision": "LEGITIME",
        "champs_a_reporter": ["NOTE"],
    })
    assert refus.status_code == 422

    fusion = connecte.post("/api/v1/doublons-potentiels/decision", json={
        "operation_a_id": a["id"], "operation_b_id": b_id, "decision": "FUSIONNEE",
        "champs_a_reporter": ["NOTE", "DESCRIPTION", "CATEGORIE", "NATURE"],
    })
    assert fusion.status_code == 200, fusion.text
    original = fusion.json()["operation_a"]
    assert original["montant"] == {"montant": "10.00", "devise": "USD"}
    assert original["description"] == "Trajet en taxi"
    assert original["note"] == "Facture 123"
    assert original["categorie"]["id"] == transport
    assert original["nature"] == "UTILE"
    assert fusion.json()["operation_b"]["statut"] == "ANNULEE"

    # La note reportée est visible dans le journal des modifications.
    evenements = connecte.get("/api/v1/evenements", params={"operation_id": a["id"]}).json()
    assert any((e["nouvelle_valeur"] or {}).get("note") == "Facture 123"
               for e in evenements["elements"])
    assert solde_devise(connecte, portefeuille["id"], "USD") == "990.00"
