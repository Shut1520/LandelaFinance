"""Intégration PostgreSQL du noyau (M1).

Exécuté seulement si `FINTRACK_TEST_DATABASE_URL` désigne une base PostgreSQL
**jetable** (le test crée puis supprime `verif_m1`/`verif_m1_echec` et `schema_version`).
"""
from __future__ import annotations

import os
from pathlib import Path

import pytest
from sqlalchemy import text
from sqlalchemy.exc import ProgrammingError

from app.core.database_postgres import DatabasePostgres

URL = os.environ.get("FINTRACK_TEST_DATABASE_URL")

pytestmark = pytest.mark.integration


def _nettoyer(base: DatabasePostgres) -> None:
    with base.moteur.begin() as conn:
        conn.execute(text("DROP TABLE IF EXISTS verif_m1"))
        conn.execute(text("DROP TABLE IF EXISTS verif_m1_echec"))
        conn.execute(text("DROP TABLE IF EXISTS schema_version"))


@pytest.mark.skipif(not URL, reason="FINTRACK_TEST_DATABASE_URL absent")
def test_schema_version_transactions_et_migrations(tmp_path: Path) -> None:
    assert URL is not None
    schema = tmp_path / "schema.sql"
    schema.write_text(
        "CREATE TABLE verif_m1 (id INTEGER PRIMARY KEY, valeur TEXT NOT NULL);",
        encoding="utf-8",
    )
    migrations = tmp_path / "migrations"
    migrations.mkdir()
    # Plusieurs instructions dans un même script : le noyau les exécute dans une transaction.
    (migrations / "002_note.sql").write_text(
        "ALTER TABLE verif_m1 ADD COLUMN note TEXT;\n"
        "CREATE INDEX idx_verif_m1_note ON verif_m1 (note);\n",
        encoding="utf-8",
    )

    base = DatabasePostgres(URL, schema_path=schema, migrations_dir=migrations, version_initiale=1)
    try:
        _nettoyer(base)
        assert base.initialiser() == 2

        with base.ecriture() as session:
            session.execute(text("INSERT INTO verif_m1 (id, valeur, note) VALUES (1, 'ok', 'm1')"))
        with base.lecture() as session:
            assert session.execute(text("SELECT valeur FROM verif_m1 WHERE id = 1")).scalar_one() == "ok"
        assert base.version_schema() == 2
    finally:
        _nettoyer(base)
        base.fermer()


@pytest.mark.skipif(not URL, reason="FINTRACK_TEST_DATABASE_URL absent")
def test_migration_en_echec_est_annulee(tmp_path: Path) -> None:
    assert URL is not None
    schema = tmp_path / "schema.sql"
    schema.write_text(
        "CREATE TABLE verif_m1_echec (id INTEGER PRIMARY KEY, valeur TEXT NOT NULL);",
        encoding="utf-8",
    )
    migrations = tmp_path / "migrations"
    migrations.mkdir()
    (migrations / "002_casse.sql").write_text(
        "ALTER TABLE verif_m1_echec ADD COLUMN note TEXT;\n"
        "ALTER TABLE table_absente ADD COLUMN x TEXT;\n",
        encoding="utf-8",
    )

    base = DatabasePostgres(URL, schema_path=schema, migrations_dir=migrations, version_initiale=1)
    try:
        _nettoyer(base)
        with pytest.raises(ProgrammingError):
            base.initialiser()
        assert base.version_schema() == 1
        with base.moteur.connect() as conn:
            colonnes = [
                ligne[0]
                for ligne in conn.execute(text(
                    "SELECT column_name FROM information_schema.columns "
                    "WHERE table_schema = current_schema() AND table_name = 'verif_m1_echec'"
                ))
            ]
        assert "note" not in colonnes
    finally:
        _nettoyer(base)
        base.fermer()
