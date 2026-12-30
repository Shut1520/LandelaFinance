"""Contrôle du schéma v8 et d'un registre fictif sur les deux moteurs."""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from datetime import UTC, datetime
from pathlib import Path
from threading import Barrier

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.core.config import Config
from app.core.database import Database
from app.core.database_postgres import DatabasePostgres
from app.main import create_app

pytestmark = pytest.mark.integration

PREFIXE = "/api/v1"


def test_schema_v8_et_donnees_initiales(tmp_path: Path, url_postgres_isolee: str) -> None:
    sqlite = Database(tmp_path / "parite.db")
    postgres = DatabasePostgres(url_postgres_isolee)
    try:
        assert sqlite.initialiser() == postgres.initialiser() == postgres.initialiser() == 8
        with sqlite.lecture() as local, postgres.lecture() as distant:
            definitions = local.execute(text(
                "SELECT type, name FROM sqlite_master WHERE sql IS NOT NULL "
                "AND name NOT LIKE 'sqlite_%'"
            )).all()
            objets = {
                "table": distant.execute(text(
                    "SELECT table_name FROM information_schema.tables "
                    "WHERE table_schema=current_schema() AND table_type='BASE TABLE'"
                )).scalars().all(),
                "view": distant.execute(text(
                    "SELECT table_name FROM information_schema.views WHERE table_schema=current_schema()"
                )).scalars().all(),
                "index": distant.execute(text(
                    "SELECT indexname FROM pg_indexes WHERE schemaname=current_schema()"
                )).scalars().all(),
                "trigger": distant.execute(text(
                    "SELECT trigger_name FROM information_schema.triggers "
                    "WHERE trigger_schema=current_schema()"
                )).scalars().all(),
            }
            assert not [(kind, name) for kind, name in definitions if name not in objets[kind]]
            colonnes_pg = distant.execute(text(
                "SELECT table_name, column_name FROM information_schema.columns "
                "WHERE table_schema=current_schema()"
            )).all()
            for kind, name in definitions:
                if kind == "table":
                    colonnes_sqlite = local.execute(text(
                        "SELECT name FROM pragma_table_info(:table)"
                    ), {"table": name}).scalars().all()
                    assert set(colonnes_sqlite) == {colonne for table, colonne in colonnes_pg if table == name}
            for requete in (
                "SELECT code, nom, symbole, decimales, active FROM devise ORDER BY code",
                "SELECT id, nom, sens, personnalisee, active FROM categorie ORDER BY id",
                "SELECT cle, valeur, description FROM parametre ORDER BY cle",
                "SELECT id, canal, actif, destination FROM notification_externe_config",
            ):
                assert local.execute(text(requete)).all() == distant.execute(text(requete)).all()
        for base in (sqlite, postgres):
            with pytest.raises(IntegrityError), base.ecriture() as session:
                session.execute(text("INSERT INTO compte (nom, type_compte) VALUES ('Fictif', 'ESPECES')"))
                session.execute(text("DELETE FROM compte WHERE nom = 'Fictif'"))
            with base.lecture() as session:
                assert session.execute(text("SELECT COUNT(*) FROM compte")).scalar_one() == 0
    finally:
        sqlite.fermer()
        postgres.fermer()


def _app(config: Config) -> FastAPI:
    app = create_app(config)
    app.state.horloge = lambda: datetime(2026, 6, 15, 12, tzinfo=UTC)
    return app


def _post(client: TestClient, chemin: str, corps: dict, attendu: int = 201) -> dict:
    reponse = client.post(PREFIXE + chemin, json=corps)
    assert reponse.status_code == attendu, (chemin, reponse.text)
    return reponse.json()


def _connexion(client: TestClient) -> None:
    _post(client, "/auth/acces", {"nom_utilisateur": "alice-test", "mot_de_passe": "mot-de-passe-fictif"})


def _compte(client: TestClient, nom: str, devise: str, solde: str) -> int:
    return _post(client, "/comptes", {
        "nom": nom, "type_compte": "ESPECES",
        "devises": [{"devise": devise, "solde_initial": solde}],
    })["id"]


def _categorie(client: TestClient, nom: str) -> int:
    donnees = client.get(PREFIXE + "/categories")
    assert donnees.status_code == 200, donnees.text
    return next(c["id"] for c in donnees.json() if c["nom"] == nom)


def _depense(compte: int, categorie: int, montant: str, description: str) -> dict:
    return {
        "compte_id": compte, "categorie_id": categorie, "nature": "NECESSAIRE", "devise": "USD",
        "montant": montant, "description": description, "date_operation": "2026-06-15",
    }


def _registre(config: Config) -> dict:
    app = _app(config)
    with TestClient(app, base_url="http://127.0.0.1:8000", raise_server_exceptions=False) as client:
        assert app.state.db.version_schema() == 8
        _connexion(client)
        caisse = _compte(client, "Caisse fictive", "USD", "100.00")
        mobile = _compte(client, "Téléphone fictif", "CDF", "0")
        alimentation = _categorie(client, "Alimentation")
        salaire = _categorie(client, "Salaire")

        _post(client, "/taux-change", {"taux": "2750"})
        _post(client, "/taux-change", {"taux": "2800", "motif": "Essai fictif"})
        _post(client, "/revenus", {
            "compte_id": caisse, "montant": "50.00", "devise": "USD",
            "categorie_id": salaire, "nature": "REGULIER", "date_operation": "2026-06-15",
        })
        depense = _post(client, "/depenses", _depense(caisse, alimentation, "35.00", "Courses"))
        doublon = _post(client, "/depenses", _depense(caisse, alimentation, "35.00", "Courses"), 409)
        transfert = _post(client, "/transferts", {
            "compte_source_id": caisse, "devise_source": "USD",
            "compte_destination_id": mobile, "devise_destination": "CDF",
            "montant": "20.00", "date_operation": "2026-06-15",
        })
        refus = _post(client, "/depenses", _depense(caisse, alimentation, "200.00", "Refus"), 422)
        _post(client, f"/operations/{depense['operation']['id']}/annulation",
              {"motif": "Essai fictif", "confirmation": True}, 200)
        budget = _post(client, "/budgets", {
            "libelle": "Budget fictif", "portee": "GLOBAL", "devise": "USD",
            "periode_debut": "2026-06-01", "periode_fin": "2026-06-30",
            "montant_global": "120.00",
        })
        suivi = client.get(f"{PREFIXE}/budgets/{budget['id']}/suivi")
        assert suivi.status_code == 200, suivi.text
        export = client.get(PREFIXE + "/export/transactions.csv")
        assert export.status_code == 200, export.text
        with app.state.db.lecture() as session:
            soldes = session.execute(text(
                "SELECT devise_code, solde_mineur FROM v_solde_compte ORDER BY compte_id"
            )).all()
            journal = session.execute(text(
                "SELECT type_evenement, entite_type FROM evenement_historique ORDER BY id"
            )).all()
        return {
            "mouvements_transfert": [i["montant"] for i in transfert["mouvements"]],
            "soldes": soldes, "journal": journal, "doublon": doublon["code"], "refus": refus["code"],
            "budget": suivi.json(),
        }


def test_parite_du_registre_et_du_budget(config: Config, url_postgres_isolee: str) -> None:
    sqlite = _registre(config)
    postgres = _registre(replace(config, database_url=url_postgres_isolee))
    assert sqlite == postgres
    assert postgres["soldes"] == [("USD", 13000), ("CDF", 56000)]
    assert postgres["doublon"] == "DOUBLON_POTENTIEL"
    assert postgres["refus"] == "FONDS_INSUFFISANTS"


def test_deux_depenses_concurrentes_ne_depassent_pas_le_solde(
    config: Config, url_postgres_isolee: str,
) -> None:
    app = _app(replace(config, database_url=url_postgres_isolee))
    with TestClient(app, base_url="http://127.0.0.1:8000", raise_server_exceptions=False) as client:
        _connexion(client)
        caisse = _compte(client, "Caisse fictive", "USD", "100.00")
        alimentation = _categorie(client, "Alimentation")
        barriere = Barrier(2)

        def envoyer(montant: str):
            barriere.wait(timeout=10)
            return client.post(PREFIXE + "/depenses", json=_depense(caisse, alimentation, montant, montant))

        with ThreadPoolExecutor(max_workers=2) as pool:
            reponses = list(pool.map(envoyer, ("70.00", "80.00")))
        assert sorted(r.status_code for r in reponses) == [201, 422], [r.text for r in reponses]
        assert next(r for r in reponses if r.status_code == 422).json()["code"] == "FONDS_INSUFFISANTS"
        with app.state.db.lecture() as session:
            assert session.execute(text("SELECT solde_mineur FROM v_solde_compte")).scalar_one() in (2000, 3000)

        sauvegarde = client.post(PREFIXE + "/sauvegardes")
        assert sauvegarde.status_code == 503
        assert sauvegarde.json()["code"] == "FONCTION_INDISPONIBLE"
