"""Accès centralisé à la base SQLite (AR-05, AR-06, AR-07, AR-08, AR-19).

- schema.sql est la source de vérité : la base n'est jamais créée par create_all.
- La version du schéma est dans PRAGMA user_version ; les évolutions passent
  par des scripts numérotés dans database/migrations (NNN_description.sql).
- Pragmas à chaque connexion : clés étrangères, WAL, synchronous FULL, busy_timeout.
- Une écriture = une transaction BEGIN IMMEDIATE ; une lecture = BEGIN simple.
"""
from __future__ import annotations

import re
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

from sqlalchemy import URL, Engine, create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import MIGRATIONS_DIR, SCHEMA_PATH

VERSION_SCHEMA_INITIAL = 1
VERSION_SCHEMA_COURANTE = 4
BUSY_TIMEOUT_MS = 5000
_OPTION_DEBUT = "fintrack_debut"
_MIGRATION_RE = re.compile(r"^(\d{3})_.+\.sql$")


def _creer_moteur(db_path: Path) -> Engine:
    # hide_parameters : les valeurs (montants, noms) n'apparaissent jamais dans les messages d'erreur (AR-16).
    moteur = create_engine(URL.create("sqlite", database=str(db_path)), hide_parameters=True)

    @event.listens_for(moteur, "connect")
    def _a_la_connexion(dbapi_conn, _record) -> None:  # noqa: ANN001
        # Le pilote ne gère plus les transactions : c'est l'événement "begin" qui les ouvre.
        dbapi_conn.isolation_level = None
        curseur = dbapi_conn.cursor()
        curseur.execute("PRAGMA foreign_keys = ON")
        curseur.execute("PRAGMA journal_mode = WAL")
        curseur.execute("PRAGMA synchronous = FULL")
        curseur.execute(f"PRAGMA busy_timeout = {BUSY_TIMEOUT_MS}")
        curseur.close()

    @event.listens_for(moteur, "begin")
    def _au_debut(conn) -> None:  # noqa: ANN001
        mode = conn.get_execution_options().get(_OPTION_DEBUT, "DEFERRED")
        # Une lecture ne peut pas écrire par mégarde (pas de promotion de verrou en cours de route).
        conn.exec_driver_sql(f"PRAGMA query_only = {1 if mode == 'DEFERRED' else 0}")
        conn.exec_driver_sql(f"BEGIN {mode}")

    return moteur


class Database:
    """Moteur, initialisation du schéma et fabriques de sessions."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = db_path
        self.moteur = _creer_moteur(db_path)
        moteur_ecriture = self.moteur.execution_options(**{_OPTION_DEBUT: "IMMEDIATE"})
        self._sessions_lecture = sessionmaker(bind=self.moteur, expire_on_commit=False)
        self._sessions_ecriture = sessionmaker(bind=moteur_ecriture, expire_on_commit=False)

    # ---------- schéma ----------
    def version_schema(self) -> int:
        with self.moteur.connect() as conn:
            return int(conn.exec_driver_sql("PRAGMA user_version").scalar_one())

    def _executer_script(self, sql: str, version: int) -> None:
        with self.moteur.connect() as conn:
            brut = conn.connection.driver_connection
            brut.executescript(
                f"PRAGMA query_only = 0;\nBEGIN IMMEDIATE;\n{sql}\nPRAGMA user_version = {version};\nCOMMIT;"
            )

    def initialiser(self) -> int:
        """Crée la base depuis schema.sql si elle est vide, puis applique les migrations."""
        version = self.version_schema()
        if version == 0:
            if self._contient_des_tables():
                raise RuntimeError("Base existante sans version de schéma : initialisation refusée.")
            self._executer_script(SCHEMA_PATH.read_text(encoding="utf-8"), VERSION_SCHEMA_INITIAL)
            version = VERSION_SCHEMA_INITIAL
        for numero, chemin in _migrations_disponibles():
            if numero > version:
                self._executer_script(chemin.read_text(encoding="utf-8"), numero)
                version = numero
        return version

    def _contient_des_tables(self) -> bool:
        with self.moteur.connect() as conn:
            n = conn.exec_driver_sql("SELECT COUNT(*) FROM sqlite_master WHERE type = 'table'").scalar_one()
            return n > 0

    # ---------- transactions ----------
    @contextmanager
    def ecriture(self) -> Iterator[Session]:
        """Transaction d'écriture BEGIN IMMEDIATE : validée à la sortie, annulée sur erreur."""
        with self._sessions_ecriture() as session, session.begin():
            yield session

    @contextmanager
    def lecture(self) -> Iterator[Session]:
        """Transaction de lecture : rien n'est validé. La fermeture annule la transaction
        sans expirer les objets lus, qui restent utilisables après la sortie."""
        with self._sessions_lecture() as session:
            yield session

    def fermer(self) -> None:
        self.moteur.dispose()


def _migrations_disponibles() -> list[tuple[int, Path]]:
    if not MIGRATIONS_DIR.exists():
        return []
    trouvees = []
    for chemin in MIGRATIONS_DIR.iterdir():
        m = _MIGRATION_RE.match(chemin.name)
        if m:
            trouvees.append((int(m.group(1)), chemin))
    return sorted(trouvees)
