"""Deux testeurs fictifs utilisent des instances et des bases réellement séparées."""
from __future__ import annotations

import os
from collections.abc import Iterator
from contextlib import ExitStack
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg import sql
from sqlalchemy.engine import make_url

from app.core.config import Config, InstanceBeta, _url_postgres
from app.main import create_app
from scripts.provisionner_testeur import provisionner_acces, provisionner_base

pytestmark = pytest.mark.integration

API = "/api/v1"


@pytest.fixture
def instances_beta(tmp_path: Path) -> Iterator[tuple[str, list[Config]]]:
    url = _url_postgres(os.environ.get("FINTRACK_TEST_DATABASE_URL"))
    if url is None:
        pytest.skip("FINTRACK_TEST_DATABASE_URL absent")
    admin = url.replace("postgresql+psycopg://", "postgresql://", 1)
    configurations = []
    with psycopg.connect(admin, autocommit=True) as conn:
        droits = conn.execute("SELECT rolcreatedb, rolcreaterole FROM pg_roles WHERE rolname=current_user").fetchone()
        if not all(droits):
            pytest.skip("Le rôle PostgreSQL de test doit avoir CREATEDB et CREATEROLE.")
        try:
            for suffixe in ("a", "b"):
                identifiant = f"recette_{suffixe}_{uuid4().hex[:12]}"
                beta = InstanceBeta(identifiant, f"https://{identifiant.replace('_', '-')}.beta.example")
                mot_de_passe = uuid4().hex
                provisionner_base(url, beta, mot_de_passe)
                cible = make_url(url).set(database=beta.nom_postgres, username=beta.nom_postgres, password=mot_de_passe)
                configurations.append(Config(
                    data_dir=tmp_path,
                    database_url=cible.render_as_string(hide_password=False),
                    beta=beta,
                    cookie_secure=True,
                ))
            yield admin, configurations
        finally:
            for config in configurations:
                nom = sql.Identifier(config.beta.nom_postgres)
                conn.execute(sql.SQL("DROP DATABASE {} WITH (FORCE)").format(nom))
                conn.execute(sql.SQL("DROP ROLE {}").format(nom))


def test_isolation_des_acces_budgets_et_exports(instances_beta: tuple[str, list[Config]]) -> None:
    _, (alice, bob) = instances_beta

    # PostgreSQL interdit également une connexion directe du rôle A sur la base B.
    url_croisee = make_url(alice.database_url).set(database=bob.beta.nom_postgres)
    with pytest.raises(psycopg.OperationalError, match="permission denied"):
        with psycopg.connect(url_croisee.render_as_string(hide_password=False).replace("+psycopg", "", 1)):
            pytest.fail("Le rôle d’Alice a ouvert la base de Bob.")

    with pytest.raises(RuntimeError, match="provisionné"):
        with TestClient(create_app(alice), base_url=alice.beta.origine):
            pytest.fail("Une instance sans accès initial a démarré.")

    codes = [provisionner_acces(alice, "alice"), provisionner_acces(bob, "bob")]
    with ExitStack() as pile:
        clients = [
            pile.enter_context(TestClient(create_app(config), base_url=config.beta.origine,
                                          headers={"Origin": config.beta.origine}))
            for config in (alice, bob)
        ]
        app_alice, app_bob = clients
        tentative = app_bob.post(API + "/auth/recuperation", json={
            "code_recuperation": codes[0], "nouveau_mot_de_passe": "mot-de-passe-inapplicable",
        })
        assert tentative.status_code == 401, tentative.text
        for client, config, code, nom in zip(clients, (alice, bob), codes, ("alice", "bob"), strict=True):
            creation = client.post(API + "/auth/acces", json={
                "nom_utilisateur": "autre", "mot_de_passe": "mot-de-passe-inapplicable",
            })
            assert creation.status_code == 403
            password = f"mot-de-passe-fictif-{nom}"
            activation = client.post(API + "/auth/recuperation", json={
                "code_recuperation": code, "nouveau_mot_de_passe": password,
            })
            assert activation.status_code == 200, activation.text
            assert activation.json()["nouveau_code_recuperation"] != code
            connexion = client.post(API + "/auth/connexion", json={
                "nom_utilisateur": nom, "mot_de_passe": password,
            })
            assert connexion.status_code == 200, connexion.text
            cookie = connexion.headers["set-cookie"]
            assert cookie.startswith("__Host-fintrack_session=")
            assert {"secure", "httponly", "samesite=strict", "path=/"} <= {
                attribut.strip().lower() for attribut in cookie.split(";")[1:]
            }
            assert "domain=" not in cookie.lower()

            caisse = client.post(API + "/comptes", json={
                "nom": f"Caisse {nom}", "type_compte": "ESPECES",
                "devises": [{"devise": "USD", "solde_initial": "100.00"}],
            })
            assert caisse.status_code == 201, caisse.text
            assert caisse.json()["id"] == 1
            budget = client.post(API + "/budgets", json={
                "libelle": f"Budget {nom}", "portee": "GLOBAL", "devise": "USD",
                "periode_debut": "2026-01-01", "periode_fin": "2026-01-31", "montant_global": "50.00",
            })
            assert budget.status_code == 201, budget.text
            assert budget.json()["id"] == 1
            categorie = next(c["id"] for c in client.get(API + "/categories").json() if c["nom"] == "Alimentation")
            depense = client.post(API + "/depenses", json={
                "compte_id": 1, "montant": "10.00", "devise": "USD", "categorie_id": categorie,
                "nature": "NECESSAIRE", "description": f"Courses {nom}", "date_operation": "2026-01-15",
            }, headers={"Idempotency-Key": "meme-cle"})
            assert depense.status_code == 201, depense.text

        for client, nom, autre in ((app_alice, "alice", "bob"), (app_bob, "bob", "alice")):
            assert client.get(API + "/budgets/1").json()["libelle"] == f"Budget {nom}"
            export = client.get(API + "/export/transactions.csv", params={
                "periode": "PERSONNALISEE", "debut": "2026-01-01", "fin": "2026-01-31",
            })
            assert export.status_code == 200
            assert f"Courses {nom}" in export.text
            assert f"Courses {autre}" not in export.text

        jeton = app_alice.cookies.get(alice.nom_cookie)
        session_croisee = app_bob.get(API + "/budgets/1", headers={"Cookie": f"{bob.nom_cookie}={jeton}"})
        assert session_croisee.status_code == 401
        assert app_bob.get(API + "/budgets/1", headers={"Host": alice.beta.hote}).status_code == 403
        assert app_bob.post(API + "/auth/deconnexion", headers={"Origin": alice.beta.origine}).status_code == 403
        deconnexion = app_bob.post(API + "/auth/deconnexion")
        assert deconnexion.status_code == 204
        assert "secure" in deconnexion.headers["set-cookie"].lower()
        assert app_bob.get(API + "/budgets/1").status_code == 401
        assert app_alice.get(API + "/budgets/1").status_code == 200


def test_le_demarrage_refuse_une_base_ouverte_a_public(instances_beta: tuple[str, list[Config]]) -> None:
    admin, (alice, _) = instances_beta
    provisionner_acces(alice, "alice")
    with psycopg.connect(admin, autocommit=True) as conn:
        conn.execute(sql.SQL("GRANT CONNECT ON DATABASE {} TO PUBLIC").format(
            sql.Identifier(alice.beta.nom_postgres)
        ))
    with pytest.raises(RuntimeError, match="doit être privée"):
        with TestClient(create_app(alice), base_url=alice.beta.origine):
            pytest.fail("Une instance sur une base ouverte à PUBLIC a démarré.")
