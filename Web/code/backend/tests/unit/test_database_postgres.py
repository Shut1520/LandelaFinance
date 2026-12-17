"""Noyau PostgreSQL de la version web (M1) : tests sans serveur."""
from __future__ import annotations

from pathlib import Path

import pytest

from app.core.database_postgres import DatabasePostgres, lister_migrations


def test_url_non_postgresql_refusee() -> None:
    with pytest.raises(ValueError, match="PostgreSQL"):
        DatabasePostgres("sqlite:///fintrack.db")


def test_dialecte_psycopg_charge() -> None:
    base = DatabasePostgres("postgresql+psycopg://u:p@localhost:5432/fintrack")
    try:
        assert base.moteur.dialect.name == "postgresql"
        assert base.moteur.dialect.driver == "psycopg"
    finally:
        base.fermer()


def test_migrations_triees_et_filtrees(tmp_path: Path) -> None:
    (tmp_path / "010_seconde.sql").write_text("SELECT 1;", encoding="utf-8")
    (tmp_path / "009_premiere.sql").write_text("SELECT 1;", encoding="utf-8")
    (tmp_path / "note.txt").write_text("ignoré", encoding="utf-8")
    assert [numero for numero, _ in lister_migrations(tmp_path)] == [9, 10]


def test_dossier_de_migrations_absent(tmp_path: Path) -> None:
    assert lister_migrations(tmp_path / "absent") == []
