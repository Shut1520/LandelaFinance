from __future__ import annotations

import sqlite3

import pytest
from sqlalchemy import text

from app.core.database import VERSION_SCHEMA_INITIAL, Database


def test_initialisation_depuis_schema(db: Database) -> None:
    assert db.version_schema() == VERSION_SCHEMA_INITIAL
    with db.lecture() as s:
        tables = s.execute(text("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")).scalar_one()
        triggers = s.execute(text("SELECT COUNT(*) FROM sqlite_master WHERE type='trigger'")).scalar_one()
        categories = s.execute(text("SELECT COUNT(*) FROM categorie")).scalar_one()
        nom = s.execute(text("SELECT nom FROM categorie WHERE nom LIKE 'Sant%'")).scalar_one()
    assert tables == 38
    assert triggers == 58
    assert categories == 15
    assert nom == "Santé"  # lu en UTF-8


def test_initialisation_idempotente(db: Database) -> None:
    assert db.initialiser() == VERSION_SCHEMA_INITIAL
    with db.lecture() as s:
        assert s.execute(text("SELECT COUNT(*) FROM devise")).scalar_one() == 2


def test_refus_base_sans_version(tmp_path) -> None:
    chemin = tmp_path / "etrangere.db"
    sqlite3.connect(chemin).execute("CREATE TABLE x (a)").connection.commit()
    base = Database(chemin)
    with pytest.raises(RuntimeError):
        base.initialiser()
    base.fermer()


def test_pragmas(db: Database) -> None:
    with db.lecture() as s:
        assert s.execute(text("PRAGMA foreign_keys")).scalar_one() == 1
        assert s.execute(text("PRAGMA journal_mode")).scalar_one() == "wal"
        assert s.execute(text("PRAGMA synchronous")).scalar_one() == 2  # FULL
        assert s.execute(text("PRAGMA busy_timeout")).scalar_one() == 5000


def test_ecriture_prend_le_verrou_des_le_debut(db: Database) -> None:
    autre = sqlite3.connect(db.db_path, timeout=0, isolation_level=None)
    with db.ecriture() as s:
        s.execute(text("SELECT 1"))  # ouvre la transaction : BEGIN IMMEDIATE
        with pytest.raises(sqlite3.OperationalError, match="locked"):
            autre.execute("BEGIN IMMEDIATE")
    autre.execute("BEGIN IMMEDIATE")  # libéré après la sortie
    autre.execute("ROLLBACK")
    autre.close()


def test_lecture_ne_prend_pas_le_verrou(db: Database) -> None:
    autre = sqlite3.connect(db.db_path, timeout=0, isolation_level=None)
    with db.lecture() as s:
        s.execute(text("SELECT COUNT(*) FROM devise"))
        autre.execute("BEGIN IMMEDIATE")
        autre.execute("ROLLBACK")
    autre.close()


def test_ecriture_annulee_sur_erreur(db: Database) -> None:
    with pytest.raises(RuntimeError):
        with db.ecriture() as s:
            s.execute(text("INSERT INTO tiers (nom) VALUES ('Marie')"))
            raise RuntimeError("échec")
    with db.lecture() as s:
        assert s.execute(text("SELECT COUNT(*) FROM tiers")).scalar_one() == 0


def test_ecriture_validee(db: Database) -> None:
    with db.ecriture() as s:
        s.execute(text("INSERT INTO tiers (nom) VALUES ('Marie')"))
    with db.lecture() as s:
        assert s.execute(text("SELECT COUNT(*) FROM tiers")).scalar_one() == 1


def test_triggers_actifs(db: Database) -> None:
    with pytest.raises(Exception, match="CI-03"):
        with db.ecriture() as s:
            s.execute(text("INSERT INTO compte (nom, type_compte) VALUES ('Cash', 'ESPECES')"))
            s.execute(text("DELETE FROM compte"))


def test_lecture_ne_peut_pas_ecrire(db: Database) -> None:
    with pytest.raises(Exception, match="readonly|query_only|attempt to write"):
        with db.lecture() as s:
            s.execute(text("INSERT INTO tiers (nom) VALUES ('Marie')"))


def test_ecriture_apres_lecture_sur_la_meme_connexion(db: Database) -> None:
    for _ in range(3):  # la connexion revient au pool : le mode lecture ne doit pas persister
        with db.lecture() as s:
            s.execute(text("SELECT 1"))
        with db.ecriture() as s:
            s.execute(text("INSERT INTO tiers (nom) VALUES ('Marie')"))
