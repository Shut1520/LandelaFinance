"""CPT-01 à CPT-09, CPT-11, DEV-01 : comptes multi-devises, état, relevé et patrimoine."""
from __future__ import annotations

import sqlite3

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

URL = "/api/v1/comptes"


def creer(c: TestClient, nom: str = "Portefeuille", type_compte: str = "ESPECES", devises=None, **extra) -> dict:
    corps = {"nom": nom, "type_compte": type_compte,
             "devises": devises if devises is not None else [{"devise": "USD", "solde_initial": "100.50"}], **extra}
    r = c.post(URL, json=corps)
    assert r.status_code == 201, r.text
    return r.json()


def mouvement(app: FastAPI, compte_id: int, montant: int, devise: str = "USD", date: str = "2099-01-01",
              statut: str = "ACTIVE") -> None:
    """La saisie n'existe pas encore : un mouvement est inséré directement, comme le ferait le module Saisie."""
    with sqlite3.connect(app.state.db.db_path) as conn:
        conn.execute("PRAGMA foreign_keys = ON")
        op = conn.execute(
            "INSERT INTO operation (type_operation, date_operation, description, montant_mineur, devise_code) "
            "VALUES (?, ?, 'Essai', ?, ?)", ("REVENU" if montant > 0 else "DEPENSE", date, abs(montant), devise)).lastrowid
        conn.execute("INSERT INTO mouvement_compte (operation_id, compte_id, montant_mineur, devise_code, date_valeur) "
                     "VALUES (?, ?, ?, ?, ?)", (op, compte_id, montant, devise, date))
        if statut == "ANNULEE":
            conn.execute("UPDATE operation SET statut = 'ANNULEE', annule_le = '2099-01-02T00:00:00Z', "
                         "motif_annulation = 'erreur' WHERE id = ?", (op,))


def journal(app: FastAPI, compte_id: int) -> list[str]:
    with sqlite3.connect(app.state.db.db_path) as conn:
        return [r[0] for r in conn.execute(
            "SELECT type_evenement FROM evenement_historique WHERE entite_type = 'compte' AND entite_id = ? ORDER BY id",
            (compte_id,))]


# ---------- création (CA-CO-01, CA-CO-02) ----------
def test_creer_multi_devises(connecte: TestClient, app: FastAPI) -> None:
    compte = creer(connecte, devises=[{"devise": "USD", "solde_initial": "100.50"}, {"devise": "CDF", "solde_initial": "35000"}])
    assert compte["nom"] == "Portefeuille" and compte["actif"] is True and compte["est_epargne"] is False
    assert compte["devises"] == [
        {"devise": "USD", "solde": {"montant": "100.50", "devise": "USD"}, "solde_initial": {"montant": "100.50", "devise": "USD"}},
        {"devise": "CDF", "solde": {"montant": "35000", "devise": "CDF"}, "solde_initial": {"montant": "35000", "devise": "CDF"}},
    ]
    assert journal(app, compte["id"]) == ["CREATION"]
    assert connecte.get(f"{URL}/{compte['id']}").json() == compte


def test_type_epargne_rend_le_compte_d_epargne(connecte: TestClient) -> None:
    assert creer(connecte, type_compte="EPARGNE")["est_epargne"] is True


@pytest.mark.parametrize("corps, champ", [
    ({"nom": "   ", "type_compte": "ESPECES", "devises": [{"devise": "USD"}]}, "nom"),
    ({"nom": "A", "type_compte": "ESPECES", "devises": [{"devise": "USD"}, {"devise": "USD"}]}, "devises"),
    ({"nom": "A", "type_compte": "ESPECES", "devises": [{"devise": "EUR"}]}, "devises.0.devise"),
    ({"nom": "A", "type_compte": "ESPECES", "devises": [{"devise": "CDF", "solde_initial": "10.5"}]}, "devises.0.solde_initial"),
])
def test_creation_refusee(connecte: TestClient, corps: dict, champ: str) -> None:
    r = connecte.post(URL, json=corps)
    assert r.status_code == 422 and r.json()["code"] == "VALIDATION"
    assert r.json()["details"]["champ"] == champ


@pytest.mark.parametrize("corps", [
    {"nom": "A", "type_compte": "COFFRE", "devises": [{"devise": "USD"}]},
    {"nom": "A", "type_compte": "ESPECES", "devises": []},
    {"nom": "A", "type_compte": "ESPECES", "devises": [{"devise": "USD", "solde_initial": "-5"}]},
])
def test_creation_refusee_par_le_schema(connecte: TestClient, corps: dict) -> None:
    r = connecte.post(URL, json=corps)
    assert r.status_code == 422 and r.json()["code"] == "VALIDATION"


def test_nom_unique_sans_tenir_compte_de_la_casse(connecte: TestClient) -> None:
    creer(connecte, nom="Banque")
    r = connecte.post(URL, json={"nom": " banque ", "type_compte": "BANQUE", "devises": [{"devise": "USD"}]})
    assert r.status_code == 422 and r.json()["details"]["champ"] == "nom"


def test_idempotence_creation(connecte: TestClient) -> None:
    corps = {"nom": "Caisse", "type_compte": "ESPECES", "devises": [{"devise": "USD"}]}
    r1 = connecte.post(URL, json=corps, headers={"Idempotency-Key": "k-1"})
    r2 = connecte.post(URL, json=corps, headers={"Idempotency-Key": "k-1"})
    assert r1.status_code == r2.status_code == 201 and r1.json() == r2.json()
    assert len(connecte.get(URL).json()["elements"]) == 1
    autre = connecte.post(URL, json={**corps, "nom": "Autre"}, headers={"Idempotency-Key": "k-1"})
    assert autre.status_code == 422
    trop_longue = connecte.post(URL, json=corps, headers={"Idempotency-Key": "x" * 129})
    assert trop_longue.status_code == 422


def test_session_exigee(client: TestClient) -> None:
    for chemin in (URL, "/api/v1/patrimoine", "/api/v1/devises", "/api/v1/taux-change/courant"):
        assert client.get(chemin).json()["code"] == "NON_AUTHENTIFIE"


# ---------- liste ----------
def test_lister_filtrer_et_paginer(connecte: TestClient) -> None:
    ids = [creer(connecte, nom=f"C{i}", type_compte="BANQUE" if i % 2 else "ESPECES")["id"] for i in range(5)]
    connecte.post(f"{URL}/{ids[0]}/desactivation", json={})
    page1 = connecte.get(URL, params={"limite": 2}).json()
    assert [c["id"] for c in page1["elements"]] == [ids[4], ids[3]] and page1["curseur_suivant"]
    page2 = connecte.get(URL, params={"limite": 2, "curseur": page1["curseur_suivant"]}).json()
    page3 = connecte.get(URL, params={"limite": 2, "curseur": page2["curseur_suivant"]}).json()
    assert [c["id"] for c in page2["elements"] + page3["elements"]] == [ids[2], ids[1], ids[0]]
    assert "curseur_suivant" not in page3
    assert [c["id"] for c in connecte.get(URL, params={"actif": "false"}).json()["elements"]] == [ids[0]]
    assert {c["type_compte"] for c in connecte.get(URL, params={"type_compte": "BANQUE"}).json()["elements"]} == {"BANQUE"}


@pytest.mark.parametrize("params", [{"limite": 0}, {"limite": 201}, {"curseur": "pas-un-curseur"}, {"type_compte": "X"}])
def test_liste_parametres_invalides(connecte: TestClient, params: dict) -> None:
    r = connecte.get(URL, params=params)
    assert r.status_code == 422 and r.json()["code"] == "VALIDATION"


def test_compte_introuvable(connecte: TestClient) -> None:
    assert connecte.get(f"{URL}/999").json()["code"] == "NON_TROUVE"
    assert connecte.get(f"{URL}/0").status_code == 422


# ---------- modification et devises (CA-CO-03) ----------
def test_modifier(connecte: TestClient, app: FastAPI) -> None:
    compte = creer(connecte)
    r = connecte.patch(f"{URL}/{compte['id']}", json={"nom": "  Poche  ", "type_compte": "EPARGNE"})
    assert r.status_code == 200 and r.json()["nom"] == "Poche" and r.json()["est_epargne"] is True
    assert connecte.patch(f"{URL}/{compte['id']}", json={}).status_code == 422
    assert journal(app, compte["id"]) == ["CREATION", "MODIFICATION"]


def test_modifier_un_compte_inactif(connecte: TestClient) -> None:
    compte = creer(connecte)
    connecte.post(f"{URL}/{compte['id']}/desactivation", json={})
    r = connecte.patch(f"{URL}/{compte['id']}", json={"nom": "X"})
    assert r.status_code == 409 and r.json()["code"] == "COMPTE_INACTIF"


def test_ajouter_une_devise(connecte: TestClient) -> None:
    compte = creer(connecte)
    r = connecte.post(f"{URL}/{compte['id']}/devises", json={"devise": "CDF", "solde_initial": "2000"})
    assert r.status_code == 201
    assert r.json() == {"devise": "CDF", "solde": {"montant": "2000", "devise": "CDF"},
                        "solde_initial": {"montant": "2000", "devise": "CDF"}}
    deja = connecte.post(f"{URL}/{compte['id']}/devises", json={"devise": "CDF"})
    assert deja.status_code == 422 and deja.json()["details"]["champ"] == "devise"
    assert connecte.post(f"{URL}/999/devises", json={"devise": "CDF"}).json()["code"] == "NON_TROUVE"


def test_lister_sources_de_financement(connecte: TestClient) -> None:
    compte = creer(connecte, devises=[
        {"devise": "USD", "solde_initial": "100.50"},
        {"devise": "CDF", "solde_initial": "2000"},
    ])
    sources = connecte.get(f"{URL}/{compte['id']}/sources", params={"devise": "USD"}).json()
    assert sources == [{
        "id": sources[0]["id"],
        "compte_id": compte["id"],
        "nature_source": "AUTRE",
        "description": "Solde initial",
        "total": {"montant": "100.50", "devise": "USD"},
        "restant": {"montant": "100.50", "devise": "USD"},
    }]
    assert connecte.get(f"{URL}/{compte['id']}/sources", params={
        "devise": "CDF", "avec_restant_seulement": "true",
    }).json()[0]["restant"] == {"montant": "2000", "devise": "CDF"}
    assert connecte.get(f"{URL}/{compte['id']}/sources", params={"devise": "EUR"}).status_code == 422
    assert connecte.get(f"{URL}/999/sources").json()["code"] == "NON_TROUVE"


# ---------- désactivation, réactivation, épargne (CA-CO-04, CA-CO-06) ----------
def test_desactiver_puis_reactiver(connecte: TestClient, app: FastAPI) -> None:
    compte = creer(connecte)
    r = connecte.post(f"{URL}/{compte['id']}/desactivation", json={"motif": "fermé"})
    assert r.status_code == 200 and r.json()["actif"] is False and r.json()["desactive_le"].endswith("Z")
    assert connecte.post(f"{URL}/{compte['id']}/desactivation", json={}).json()["desactive_le"] == r.json()["desactive_le"]
    r = connecte.post(f"{URL}/{compte['id']}/reactivation")
    assert r.json()["actif"] is True and "desactive_le" not in r.json()
    assert journal(app, compte["id"]) == ["CREATION", "DESACTIVATION", "MODIFICATION"]


def test_epargne_non_vide_ne_se_desactive_pas(connecte: TestClient) -> None:
    compte = creer(connecte, type_compte="EPARGNE")
    r = connecte.post(f"{URL}/{compte['id']}/desactivation", json={})
    assert r.status_code == 409 and r.json()["code"] == "EPARGNE_NON_VIDE"
    vide = creer(connecte, nom="Vide", type_compte="EPARGNE", devises=[{"devise": "USD"}])
    assert connecte.post(f"{URL}/{vide['id']}/desactivation", json={}).json()["actif"] is False


def test_designation_epargne(connecte: TestClient, app: FastAPI) -> None:
    compte = creer(connecte, devises=[{"devise": "USD"}])
    url = f"{URL}/{compte['id']}/designation-epargne"
    assert connecte.post(url, json={"est_epargne": True}).json()["est_epargne"] is True
    assert connecte.post(url, json={"est_epargne": False}).json()["est_epargne"] is False
    plein = creer(connecte, nom="Plein", type_compte="BANQUE", est_epargne=True)
    r = connecte.post(f"{URL}/{plein['id']}/designation-epargne", json={"est_epargne": False})
    assert r.status_code == 409 and r.json()["code"] == "EPARGNE_NON_VIDE"
    type_epargne = creer(connecte, nom="Livret", type_compte="EPARGNE", devises=[{"devise": "USD"}])
    r = connecte.post(f"{URL}/{type_epargne['id']}/designation-epargne", json={"est_epargne": False})
    assert r.status_code == 422 and r.json()["details"]["champ"] == "est_epargne"


# ---------- relevé (CPT-09) ----------
def test_releve_avec_ouverture_et_mouvements(connecte: TestClient, app: FastAPI) -> None:
    compte = creer(connecte, devises=[{"devise": "USD", "solde_initial": "10.00"}, {"devise": "CDF", "solde_initial": "500"}])
    mouvement(app, compte["id"], 250, date="2099-03-01")
    mouvement(app, compte["id"], -100, date="2099-03-02", statut="ANNULEE")
    params = {"periode": "PERSONNALISEE", "debut": "2000-01-01", "fin": "2099-12-31"}
    elements = connecte.get(f"{URL}/{compte['id']}/mouvements", params=params).json()["elements"]
    assert [(e["nature"], e["montant"]["montant"], e["statut"]) for e in elements] == [
        ("MOUVEMENT", "-1.00", "ANNULEE"), ("MOUVEMENT", "2.50", "ACTIVE"), ("OUVERTURE", "500", "ACTIVE"), ("OUVERTURE", "10.00", "ACTIVE"),
    ]
    usd = connecte.get(f"{URL}/{compte['id']}/mouvements", params={**params, "devise": "USD", "limite": 1}).json()
    suite = connecte.get(f"{URL}/{compte['id']}/mouvements",
                         params={**params, "devise": "USD", "limite": 5, "curseur": usd["curseur_suivant"]}).json()
    assert [e["montant"]["montant"] for e in usd["elements"] + suite["elements"]] == ["-1.00", "2.50", "10.00"]
    # Seul le mouvement actif compte dans le solde.
    assert connecte.get(f"{URL}/{compte['id']}").json()["devises"][0]["solde"]["montant"] == "12.50"


def test_releve_periode_par_defaut_et_devise_non_tenue(connecte: TestClient, app: FastAPI) -> None:
    compte = creer(connecte)
    mouvement(app, compte["id"], 100, date="2000-01-01")
    elements = connecte.get(f"{URL}/{compte['id']}/mouvements").json()["elements"]
    assert [e["nature"] for e in elements] == ["OUVERTURE"]  # mois courant : le mouvement de 2000 est hors période
    r = connecte.get(f"{URL}/{compte['id']}/mouvements", params={"devise": "CDF"})
    assert r.status_code == 422 and r.json()["code"] == "VALIDATION" and r.json()["details"]["champ"] == "devise"
    r = connecte.get(f"{URL}/{compte['id']}/mouvements", params={"periode": "PERSONNALISEE", "debut": "2099-02-01", "fin": "2099-01-01"})
    assert r.status_code == 422


# ---------- patrimoine et devises ----------
def test_patrimoine_sans_taux_puis_avec_taux(connecte: TestClient) -> None:
    assert connecte.get("/api/v1/patrimoine").json() == {"par_devise": [], "total_reference": {"montant": "0.00", "devise": "USD"}}
    creer(connecte, devises=[{"devise": "USD", "solde_initial": "10.00"}, {"devise": "CDF", "solde_initial": "5600"}])
    inactif = creer(connecte, nom="Ancien", devises=[{"devise": "USD", "solde_initial": "99.00"}])
    connecte.post(f"{URL}/{inactif['id']}/desactivation", json={})
    sans_taux = connecte.get("/api/v1/patrimoine").json()
    assert sans_taux == {"par_devise": [{"montant": "5600", "devise": "CDF"}, {"montant": "10.00", "devise": "USD"}]}
    connecte.post("/api/v1/taux-change", json={"taux": "2800"})
    avec_taux = connecte.get("/api/v1/patrimoine").json()
    assert avec_taux["total_reference"] == {"montant": "12.00", "devise": "USD"}
    assert avec_taux["taux_utilise"]["taux"] == "2800.0000"


def test_patrimoine_en_cdf(connecte: TestClient) -> None:
    connecte.put("/api/v1/parametres/devise_reference", json={"valeur": "CDF"})
    connecte.post("/api/v1/taux-change", json={"taux": "2800"})
    creer(connecte, devises=[{"devise": "USD", "solde_initial": "1.50"}, {"devise": "CDF", "solde_initial": "100"}])
    assert connecte.get("/api/v1/patrimoine").json()["total_reference"] == {"montant": "4300", "devise": "CDF"}


def test_devises(connecte: TestClient) -> None:
    assert connecte.get("/api/v1/devises").json() == [
        {"code": "CDF", "nom": "Franc congolais", "symbole": "FC", "decimales": 0, "active": True},
        {"code": "USD", "nom": "Dollar américain", "symbole": "$", "decimales": 2, "active": True},
    ]


def test_curseur_forge_ne_provoque_pas_d_erreur_interne(connecte: TestClient) -> None:
    from app.core.pagination import encoder_curseur
    for chemin in (URL, "/api/v1/taux-change"):
        r = connecte.get(chemin, params={"curseur": encoder_curseur(["abc"])})
        assert r.status_code == 422 and r.json()["details"]["champ"] == "curseur"


def _jour_ouverture(app: FastAPI, compte_id: int) -> str:
    with sqlite3.connect(app.state.db.db_path) as conn:
        return conn.execute("SELECT substr(cree_le, 1, 10) FROM compte_devise WHERE compte_id = ?", (compte_id,)).fetchone()[0]


def test_releve_le_mouvement_du_jour_passe_avant_l_ouverture(connecte: TestClient, app: FastAPI) -> None:
    compte = creer(connecte)
    jour = _jour_ouverture(app, compte["id"])
    mouvement(app, compte["id"], 100, date=jour)
    params = {"periode": "PERSONNALISEE", "debut": jour, "fin": jour}
    elements = connecte.get(f"{URL}/{compte['id']}/mouvements", params=params).json()["elements"]
    assert [(e["nature"], e["date"]) for e in elements] == [("MOUVEMENT", jour), ("OUVERTURE", jour)]


def test_patrimoine_avec_un_solde_negatif_converti(connecte: TestClient, app: FastAPI) -> None:
    connecte.post("/api/v1/taux-change", json={"taux": "2800"})
    creer(connecte, devises=[{"devise": "USD", "solde_initial": "10.00"}])
    cdf = creer(connecte, nom="Mobile", devises=[{"devise": "CDF"}])
    mouvement(app, cdf["id"], -5600, devise="CDF")
    corps = connecte.get("/api/v1/patrimoine").json()
    assert {"montant": "-5600", "devise": "CDF"} in corps["par_devise"]
    assert corps["total_reference"] == {"montant": "8.00", "devise": "USD"}


# ---------- entrées extrêmes et cas relevés en revue ----------
def test_entrees_extremes_sans_erreur_interne(connecte: TestClient) -> None:
    from app.core.pagination import encoder_curseur
    assert connecte.get(f"{URL}/{2**64}").status_code == 422
    assert connecte.get(f"{URL}/{2**63 - 1}").json()["code"] == "NON_TROUVE"
    r = connecte.get(URL, params={"curseur": encoder_curseur([10**30])})
    assert r.status_code == 422 and r.json()["details"]["champ"] == "curseur"
    r = connecte.get("/api/v1/taux-change", params={"periode": "PERSONNALISEE", "debut": "9999-01-01", "fin": "9999-12-31"})
    assert r.status_code == 200 and r.json() == {"elements": []}


def test_champ_inconnu_refuse(connecte: TestClient) -> None:
    compte = creer(connecte)
    r = connecte.patch(f"{URL}/{compte['id']}", json={"nom": "B", "solde": "5"})
    assert r.status_code == 422 and r.json()["code"] == "VALIDATION"
    assert connecte.post(URL, json={"nom": "C", "type_compte": "ESPECES", "est_epagne": True,
                                    "devises": [{"devise": "USD"}]}).status_code == 422


def test_nom_unique_avec_accents(connecte: TestClient) -> None:
    creer(connecte, nom="Épargne projet")
    r = connecte.post(URL, json={"nom": "épargne PROJET", "type_compte": "BANQUE", "devises": [{"devise": "USD"}]})
    assert r.status_code == 422 and r.json()["details"]["champ"] == "nom"


def test_dates_sans_periode_valent_periode_personnalisee(connecte: TestClient, app: FastAPI) -> None:
    compte = creer(connecte)
    mouvement(app, compte["id"], 100, date="2000-01-15")
    elements = connecte.get(f"{URL}/{compte['id']}/mouvements", params={"debut": "2000-01-01", "fin": "2000-01-31"}).json()["elements"]
    assert [e["nature"] for e in elements] == ["MOUVEMENT"]
    assert "operation_id" in elements[0] and "operation_id" not in connecte.get(f"{URL}/{compte['id']}/mouvements").json()["elements"][0]


def test_patrimoine_solde_nul_sans_taux(connecte: TestClient) -> None:
    creer(connecte, devises=[{"devise": "USD", "solde_initial": "3.00"}, {"devise": "CDF"}])
    assert connecte.get("/api/v1/patrimoine").json()["total_reference"] == {"montant": "3.00", "devise": "USD"}
