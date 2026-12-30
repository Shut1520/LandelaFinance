"""Chaque test PostgreSQL utilise son propre schéma, créé vide puis supprimé."""
from __future__ import annotations

import os
from collections.abc import Iterator
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql
from sqlalchemy import create_engine, make_url

from app.core.config import Config, InstanceBeta, _url_postgres
from scripts.provisionner_testeur import administrer_base, provisionner_base


@pytest.fixture
def url_postgres_isolee() -> Iterator[str]:
    url = _url_postgres(os.environ.get("FINTRACK_TEST_DATABASE_URL"))
    if url is None:
        pytest.skip("FINTRACK_TEST_DATABASE_URL absent")

    admin = create_engine(url, hide_parameters=True)
    schema = "test_fintrack_" + uuid4().hex
    with admin.begin() as conn:
        conn.exec_driver_sql(f"CREATE SCHEMA {schema}")
    try:
        cible = make_url(url).update_query_dict({"options": f"-csearch_path={schema}"})
        yield cible.render_as_string(hide_password=False)
    finally:
        with admin.begin() as conn:
            conn.exec_driver_sql(f"DROP SCHEMA {schema} CASCADE")
        admin.dispose()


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
                provisionner_base(url, beta, mot_de_passe, neon=os.environ.get("FINTRACK_TEST_NEON") == "1")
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
                with administrer_base(conn, nom):
                    conn.execute(sql.SQL("SET ROLE {}").format(nom))
                    try:
                        conn.execute(sql.SQL("DROP DATABASE IF EXISTS {} WITH (FORCE)").format(nom))
                    finally:
                        conn.execute("RESET ROLE")
                conn.execute(sql.SQL("DROP ROLE {}").format(nom))
