"""SAV-01 à SAV-06 et EXP-01 : sauvegardes, restaurations, export CSV (UC-057 à UC-061 ; CA-SV-01 à CA-SV-05)."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import FastAPI
from fastapi.testclient import TestClient

from tests.api.aides_analyses import categories, creer_compte, depenser, encaisser

DECEMBRE = {"periode": "PERSONNALISEE", "debut": "2026-12-01", "fin": "2026-12-31"}


def _dossier(app: FastAPI):
    return app.state.config.sauvegardes_dir


def _creer_sauvegarde(connecte: TestClient) -> dict:
    r = connecte.post("/api/v1/sauvegardes", json={})
    assert r.status_code == 201, r.text
    return r.json()


def test_ca_sv_01_sauvegarde_manuelle_fichier_et_fiche(connecte: TestClient, app: FastAPI) -> None:
    compte = creer_compte(connecte)
    alimentation = categories(connecte)[0]
    depenser(connecte, compte["id"], alimentation["id"], "42.00")

    fiche = _creer_sauvegarde(connecte)
    assert fiche["type_sauvegarde"] == "MANUELLE"
    assert fiche["nom_fichier"].endswith("-manuelle.db")
    assert len(fiche["empreinte"]) == 64
    assert fiche["version_schema"] >= 6
    assert fiche["taille_octets"] > 0
    chemin = _dossier(app) / fiche["nom_fichier"]
    assert chemin.is_file()
    assert chemin.stat().st_size == fiche["taille_octets"]

    liste = connecte.get("/api/v1/sauvegardes").json()
    assert any(element["id"] == fiche["id"] for element in liste["elements"])


def test_sauvegarde_idempotente_meme_cle(connecte: TestClient) -> None:
    entetes = {"Idempotency-Key": "sauv-test-1"}
    premier = connecte.post("/api/v1/sauvegardes", json={}, headers=entetes)
    second = connecte.post("/api/v1/sauvegardes", json={}, headers=entetes)
    assert premier.status_code == 201 and second.status_code == 201
    assert premier.json()["id"] == second.json()["id"]


def test_ca_sv_05_telechargement_empreinte_verifiee(connecte: TestClient, app: FastAPI) -> None:
    fiche = _creer_sauvegarde(connecte)
    r = connecte.get(f"/api/v1/sauvegardes/{fiche['id']}/fichier")
    assert r.status_code == 200, r.text
    assert r.headers["content-type"].startswith("application/octet-stream")
    assert r.headers["x-empreinte-sha256"] == fiche["empreinte"]
    assert r.content[:15] == b"SQLite format 3"

    # Fichier corrompu : le téléchargement est refusé avant l'envoi.
    chemin = _dossier(app) / fiche["nom_fichier"]
    with chemin.open("ab") as fichier:
        fichier.write(b"corruption")
    refuse = connecte.get(f"/api/v1/sauvegardes/{fiche['id']}/fichier")
    assert refuse.status_code == 422
    assert refuse.json()["code"] == "SAUVEGARDE_INVALIDE"
    assert connecte.get("/api/v1/sauvegardes/999999/fichier").status_code == 404


def test_ca_sv_02_restauration_soldes_et_fiches_reinscrites(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    alimentation = categories(connecte)[0]
    depenser(connecte, compte["id"], alimentation["id"], "100.00")
    sauvegarde = _creer_sauvegarde(connecte)
    depenser(connecte, compte["id"], alimentation["id"], "50.00", date="2026-12-05T12:00:00Z")

    r = connecte.post("/api/v1/restaurations", json={
        "sauvegarde_id": sauvegarde["id"], "confirmation": True,
    })
    assert r.status_code == 201, r.text
    restauration = r.json()
    assert restauration["resultat"] == "REUSSIE"

    analyse = connecte.get("/api/v1/analyses/depenses", params=DECEMBRE).json()
    assert analyse["total"] == {"montant": "100.00", "devise": "USD"}

    fiches = connecte.get("/api/v1/sauvegardes").json()["elements"]
    types = {fiche["type_sauvegarde"] for fiche in fiches}
    assert "SECURITE" in types
    assert restauration["sauvegarde_securite_id"] in {fiche["id"] for fiche in fiches}

    journal = connecte.get("/api/v1/restaurations").json()
    assert journal["elements"][0]["id"] == restauration["id"]
    assert journal["elements"][0]["resultat"] == "REUSSIE"


def test_restauration_sans_confirmation_ne_change_rien(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    alimentation = categories(connecte)[0]
    depenser(connecte, compte["id"], alimentation["id"], "100.00")
    sauvegarde = _creer_sauvegarde(connecte)
    depenser(connecte, compte["id"], alimentation["id"], "50.00", date="2026-12-05T12:00:00Z")

    r = connecte.post("/api/v1/restaurations", json={
        "sauvegarde_id": sauvegarde["id"], "confirmation": False,
    })
    assert r.status_code == 422 and r.json()["code"] == "CONFIRMATION_REQUISE"
    analyse = connecte.get("/api/v1/analyses/depenses", params=DECEMBRE).json()
    assert analyse["total"] == {"montant": "150.00", "devise": "USD"}

    inconnu = connecte.post("/api/v1/restaurations", json={
        "sauvegarde_id": 999999, "confirmation": True,
    })
    assert inconnu.status_code == 404


def test_restauration_corrompue_refusee_donnees_intactes(connecte: TestClient, app: FastAPI) -> None:
    compte = creer_compte(connecte)
    alimentation = categories(connecte)[0]
    depenser(connecte, compte["id"], alimentation["id"], "100.00")
    sauvegarde = _creer_sauvegarde(connecte)
    depenser(connecte, compte["id"], alimentation["id"], "50.00", date="2026-12-05T12:00:00Z")
    chemin = _dossier(app) / sauvegarde["nom_fichier"]
    contenu = chemin.read_bytes()
    chemin.write_bytes(contenu[: len(contenu) // 2])  # tronqué : empreinte et intégrité KO

    r = connecte.post("/api/v1/restaurations", json={
        "sauvegarde_id": sauvegarde["id"], "confirmation": True,
    })
    assert r.status_code == 422 and r.json()["code"] == "SAUVEGARDE_INVALIDE"
    analyse = connecte.get("/api/v1/analyses/depenses", params=DECEMBRE).json()
    assert analyse["total"] == {"montant": "150.00", "devise": "USD"}
    journal = connecte.get("/api/v1/restaurations").json()
    assert any(element["resultat"] == "ECHEC" for element in journal["elements"])


def test_ca_sv_03_sauvegarde_automatique_due_ou_non(connecte: TestClient, app: FastAPI) -> None:
    # Le planificateur de démarrage peut déjà avoir créé une sauvegarde automatique.
    premier = connecte.post("/api/v1/sauvegardes/automatique/execution")
    assert premier.status_code == 200, premier.text
    if premier.json()["executee"]:
        assert premier.json()["sauvegarde"]["type_sauvegarde"] == "AUTOMATIQUE"
    second = connecte.post("/api/v1/sauvegardes/automatique/execution")
    assert second.json()["executee"] is False  # pas encore due (quotidienne)

    avance = datetime.now(timezone.utc) + timedelta(days=2)
    app.state.horloge = lambda: avance
    # L'avance expire la session (15 min d'inactivité) : on se reconnecte à la nouvelle horloge.
    assert connecte.post("/api/v1/auth/connexion", json={
        "nom_utilisateur": "emma", "mot_de_passe": "motdepasse-solide",
    }).status_code == 200
    troisieme = connecte.post("/api/v1/sauvegardes/automatique/execution")
    assert troisieme.json()["executee"] is True
    assert troisieme.json()["sauvegarde"]["type_sauvegarde"] == "AUTOMATIQUE"


def test_ca_sv_04_export_csv_transactions(connecte: TestClient) -> None:
    compte = creer_compte(connecte)
    salaire = categories(connecte, "REVENU")[0]
    alimentation = categories(connecte)[0]
    encaisser(connecte, compte["id"], salaire["id"], "250.00")
    depenser(connecte, compte["id"], alimentation["id"], "35.00", description="Courses")
    annulee = depenser(connecte, compte["id"], alimentation["id"], "10.00", date="2026-12-06T12:00:00Z")
    assert connecte.post(f"/api/v1/operations/{annulee['id']}/annulation", json={
        "motif": "Saisie erronée", "confirmation": True,
    }).status_code == 200

    r = connecte.get("/api/v1/export/transactions.csv", params=DECEMBRE)
    assert r.status_code == 200, r.text
    assert r.headers["content-type"].startswith("text/csv")
    contenu = r.content.decode("utf-8-sig")
    lignes = contenu.split("\r\n")
    assert lignes[0] == "id;date_operation;type_operation;statut;description;compte;categorie;nature;tiers;montant;devise"
    assert any(";REVENU;ACTIVE;" in ligne and ";250.00;USD" in ligne for ligne in lignes)
    assert any(";DEPENSE;ACTIVE;Courses;" in ligne and "Alimentation" in ligne for ligne in lignes)
    assert any(";DEPENSE;ANNULEE;" in ligne for ligne in lignes)

    filtre = connecte.get("/api/v1/export/transactions.csv", params={**DECEMBRE, "statut": "ACTIVE"})
    assert "ANNULEE" not in filtre.content.decode("utf-8-sig")
    invalide = connecte.get("/api/v1/export/transactions.csv", params={**DECEMBRE, "type_operation": "FOO"})
    assert invalide.status_code == 422 and invalide.json()["code"] == "VALIDATION"


def test_sauvegardes_exigent_session(client: TestClient) -> None:
    assert client.get("/api/v1/sauvegardes").status_code == 401
    assert client.post("/api/v1/sauvegardes", json={}).status_code == 401
    assert client.post("/api/v1/restaurations", json={"sauvegarde_id": 1, "confirmation": True}).status_code == 401
    assert client.get("/api/v1/export/transactions.csv").status_code == 401
