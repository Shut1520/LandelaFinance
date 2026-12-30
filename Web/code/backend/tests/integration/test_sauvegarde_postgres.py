"""Démonstration de reprise avec un vrai serveur PostgreSQL et GnuPG."""
from __future__ import annotations

import os
import shutil
from pathlib import Path

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg import sql
from sqlalchemy import text

from app.core.config import Config
from app.core.database_postgres import DatabasePostgres
from app.main import create_app
from scripts import sauvegarder_postgres as sauvegardes
from scripts.provisionner_testeur import provisionner_acces

pytestmark = pytest.mark.integration
API = "/api/v1"


def _se_connecter(client: TestClient) -> None:
    reponse = client.post(API + "/auth/connexion", json={
        "nom_utilisateur": "recette", "mot_de_passe": "mot-de-passe-fictif-de-recette",
    })
    assert reponse.status_code == 200, reponse.text


def test_reprise_chiffree_et_atomique(
    instances_beta: tuple[str, list[Config]], tmp_path: Path, monkeypatch: pytest.MonkeyPatch,
) -> None:
    for nom, variable in (("gpg", "FINTRACK_GPG"), ("pg_dump", "FINTRACK_PG_DUMP"),
                          ("pg_restore", "FINTRACK_PG_RESTORE"), ("psql", "FINTRACK_PSQL")):
        if not (os.environ.get(variable) or shutil.which(nom)):
            pytest.skip(f"{nom} absent")
    admin, (config, autre) = instances_beta
    code = provisionner_acces(config, "recette")
    phrase = "phrase-fictive-de-recette-43-test"
    archive = tmp_path / "fintrack.gpg"
    hote = config.beta.origine
    entetes = {"Origin": hote}

    with TestClient(create_app(config), base_url=hote, headers=entetes) as client:
        activation = client.post(API + "/auth/recuperation", json={
            "code_recuperation": code, "nouveau_mot_de_passe": "mot-de-passe-fictif-de-recette",
        })
        assert activation.status_code == 200, activation.text
        _se_connecter(client)
        ancien_jeton = client.cookies.get(config.nom_cookie)
        compte = client.post(API + "/comptes", json={
            "nom": "Caisse fictive de reprise", "type_compte": "ESPECES",
            "devises": [{"devise": "USD", "solde_initial": "100.00"}],
        })
        assert compte.status_code == 201, compte.text
        budget = client.post(API + "/budgets", json={
            "libelle": "Budget fictif de reprise", "portee": "GLOBAL", "devise": "USD",
            "periode_debut": "2026-01-01", "periode_fin": "2026-01-31", "montant_global": "50.00",
        })
        assert budget.status_code == 201, budget.text
        categorie = next(c["id"] for c in client.get(API + "/categories").json() if c["nom"] == "Alimentation")
        depense = client.post(API + "/depenses", json={
            "compte_id": compte.json()["id"], "montant": "17.50", "devise": "USD", "categorie_id": categorie,
            "nature": "NECESSAIRE", "description": "Courses de reprise", "date_operation": "2026-01-15",
        })
        assert depense.status_code == 201, depense.text
        suivi = client.get(f"{API}/budgets/1/suivi")
        assert suivi.status_code == 200, suivi.text
        attendu = suivi.json()

        sauvegardes.sauvegarder(config, archive, phrase)
        assert b"Budget fictif de reprise" not in archive.read_bytes()
        with pytest.raises(FileExistsError):
            sauvegardes.sauvegarder(config, archive, phrase)

    with pytest.raises(ValueError, match="autre testeur"):
        sauvegardes.restaurer(autre, archive, phrase)
    with pytest.raises(RuntimeError, match="gpg a échoué"):
        sauvegardes.restaurer(config, archive, "phrase-fictive-incorrecte-12345")
    alte = tmp_path / "alteree.gpg"
    donnees_chiffrees = bytearray(archive.read_bytes())
    donnees_chiffrees[-25] ^= 1
    alte.write_bytes(donnees_chiffrees)
    with pytest.raises(RuntimeError, match="gpg a échoué"):
        sauvegardes.restaurer(config, alte, phrase)
    with pytest.raises(RuntimeError, match="psql a échoué"):
        sauvegardes.restaurer(config, archive, phrase)

    with TestClient(create_app(config), base_url=hote, headers=entetes) as client:
        assert client.get(API + "/budgets/1/suivi", headers={
            "Cookie": f"{config.nom_cookie}={ancien_jeton}",
        }).json() == attendu

    # Le serveur jetable simule la perte du service source et un nouveau volume.
    nom = sql.Identifier(config.beta.nom_postgres)
    source_preservee = sql.Identifier(config.beta.nom_postgres + "_source")
    with psycopg.connect(admin, autocommit=True) as conn:
        conn.execute(sql.SQL("ALTER DATABASE {} RENAME TO {}").format(nom, source_preservee))
        try:
            conn.execute(sql.SQL("CREATE DATABASE {} OWNER {} ALLOW_CONNECTIONS false").format(nom, nom))
            conn.execute(sql.SQL("REVOKE ALL ON DATABASE {} FROM PUBLIC").format(nom))
            conn.execute(sql.SQL("ALTER DATABASE {} ALLOW_CONNECTIONS true").format(nom))

            executer = sauvegardes._executer

            def provoquer_un_echec(commande: list[str], **options):
                resultat = executer(commande, **options)
                if "--use-list" in commande:
                    fichier = Path(commande[commande.index("--file") + 1])
                    with fichier.open("a", encoding="utf-8") as sortie:
                        sortie.write("\nSELECT * FROM table_absente_recette;\n")
                return resultat

            with monkeypatch.context() as fautes:
                fautes.setattr(sauvegardes, "_executer", provoquer_un_echec)
                with pytest.raises(RuntimeError, match="psql a échoué"):
                    sauvegardes.restaurer(config, archive, phrase)
            vide = DatabasePostgres(config.database_url)
            try:
                assert vide.version_schema() == 0
            finally:
                vide.fermer()

            sauvegardes.restaurer(config, archive, phrase)
            with TestClient(create_app(config), base_url=hote, headers=entetes) as client:
                assert client.get(API + "/budgets/1", headers={
                    "Cookie": f"{config.nom_cookie}={ancien_jeton}",
                }).status_code == 401
                _se_connecter(client)
                assert client.get(API + "/budgets/1/suivi").json() == attendu
                with client.app.state.db.lecture() as session:
                    assert session.execute(text(
                        "SELECT solde_mineur FROM v_solde_compte"
                    )).scalar_one() == 8250
                    assert session.execute(text(
                        "SELECT count(*) FROM evenement_historique WHERE type_evenement = 'CREATION'"
                    )).scalar_one() > 0
            with pytest.raises(RuntimeError, match="psql a échoué"):
                sauvegardes.restaurer(config, archive, phrase)
        finally:
            conn.execute(sql.SQL("DROP DATABASE {} WITH (FORCE)").format(source_preservee))
