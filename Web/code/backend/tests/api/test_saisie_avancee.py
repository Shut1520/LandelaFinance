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
            description: str = "Courses") -> dict:
    r = connecte.post("/api/v1/depenses", json={
        "compte_id": compte_id, "montant": montant, "devise": "USD",
        "categorie_id": categorie_id, "nature": "NECESSAIRE", "description": description,
    })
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
    b = depense(connecte, portefeuille["id"], "10.00", alimentation)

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
    b = depense(connecte, portefeuille["id"], "10.00", alimentation)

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
    b = depense(connecte, portefeuille["id"], "10.00", alimentation)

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
