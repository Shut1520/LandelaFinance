"""Noyau d'accès PostgreSQL de la version web (M1 ; AR-05 à AR-08, AR-19).

Le schéma PostgreSQL (`database/schema_postgres.sql`) et ses migrations
(`database/migrations_postgres/NNN_*.sql`) sont la source de vérité : la base
n'est jamais créée par `create_all`. La version du schéma est tenue dans la
table `schema_version` (une ligne par version appliquée).

Une écriture ouvre une transaction SQLAlchemy validée à la sortie ; une lecture
n'est jamais validée. Les scripts SQL ne doivent pas contenir de contrôle de
transaction (`BEGIN`/`COMMIT`) : le noyau les encadre.
"""
from __future__ import annotations

import re
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

from sqlalchemy import Engine, create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import (
    MIGRATIONS_POSTGRES_DIR,
    PREFIXE_POSTGRES,
    SCHEMA_POSTGRES_PATH,
)

VERSION_SCHEMA_INITIAL = 1
VERSION_SCHEMA_COURANTE = 8  # même version fonctionnelle que le schéma SQLite (M2)
TABLE_VERSION = "schema_version"
_MIGRATION_RE = re.compile(r"^(\d{3})_.+\.sql$")


def lister_migrations(dossier: Path) -> list[tuple[int, Path]]:
    """Scripts `NNN_description.sql` du dossier, triés par numéro croissant."""
    if not dossier.exists():
        return []
    trouvees = []
    for chemin in dossier.iterdir():
        m = _MIGRATION_RE.match(chemin.name)
        if m:
            trouvees.append((int(m.group(1)), chemin))
    return sorted(trouvees)


class DatabasePostgres:
    """Moteur PostgreSQL, table de version et fabriques de sessions."""

    def __init__(
        self,
        url: str,
        schema_path: Path = SCHEMA_POSTGRES_PATH,
        migrations_dir: Path = MIGRATIONS_POSTGRES_DIR,
        version_initiale: int = VERSION_SCHEMA_INITIAL,
    ) -> None:
        if not url.startswith(PREFIXE_POSTGRES):
            raise ValueError(
                "La version web utilise PostgreSQL uniquement "
                f"({PREFIXE_POSTGRES}...)."
            )
        self.url = url
        self.schema_path = schema_path
        self.migrations_dir = migrations_dir
        self.version_initiale = version_initiale
        # hide_parameters : les valeurs (montants, noms) n'apparaissent jamais dans les erreurs (AR-16).
        self.moteur: Engine = create_engine(url, hide_parameters=True, pool_pre_ping=True)
        self._sessions_lecture = sessionmaker(bind=self.moteur, expire_on_commit=False)
        self._sessions_ecriture = sessionmaker(bind=self.moteur, expire_on_commit=False)

    # ---------- schéma ----------
    def version_schema(self) -> int:
        with self.moteur.connect() as conn:
            if not self._table_version_existe(conn):
                return 0
            return int(
                conn.execute(text(f"SELECT COALESCE(MAX(version), 0) FROM {TABLE_VERSION}")).scalar_one()
            )

    def initialiser(self) -> int:
        """Crée le schéma si la base est vide, puis applique les migrations suivantes."""
        self._creer_table_version()
        version = self.version_schema()
        if version == 0:
            if self._contient_des_tables():
                raise RuntimeError("Base existante sans version de schéma : initialisation refusée.")
            if not self.schema_path.is_file():
                raise RuntimeError(f"Schéma PostgreSQL absent : {self.schema_path}")
            self._executer_script(self.schema_path.read_text(encoding="utf-8"), self.version_initiale)
            version = self.version_initiale
        for numero, chemin in lister_migrations(self.migrations_dir):
            if numero > version:
                self._executer_script(chemin.read_text(encoding="utf-8"), numero)
                version = numero
        return version

    def _creer_table_version(self) -> None:
        with self.moteur.begin() as conn:
            conn.execute(text(
                f"CREATE TABLE IF NOT EXISTS {TABLE_VERSION} ("
                "version INTEGER PRIMARY KEY, "
                "applique_le TIMESTAMPTZ NOT NULL DEFAULT now())"
            ))

    def _table_version_existe(self, conn) -> bool:  # noqa: ANN001
        return bool(conn.execute(text(
            "SELECT EXISTS (SELECT 1 FROM information_schema.tables "
            "WHERE table_schema = current_schema() AND table_name = :nom)"
        ), {"nom": TABLE_VERSION}).scalar_one())

    def _contient_des_tables(self) -> bool:
        with self.moteur.connect() as conn:
            n = conn.execute(text(
                "SELECT COUNT(*) FROM information_schema.tables "
                "WHERE table_schema = current_schema() AND table_name <> :version"
            ), {"version": TABLE_VERSION}).scalar_one()
            return int(n) > 0

    def _executer_script(self, sql: str, version: int) -> None:
        with self.moteur.begin() as conn:
            conn.exec_driver_sql(sql)
            conn.execute(
                text(f"INSERT INTO {TABLE_VERSION} (version) VALUES (:version)"),
                {"version": version},
            )

    # ---------- transactions ----------
    @contextmanager
    def ecriture(self) -> Iterator[Session]:
        """Transaction d'écriture : validée à la sortie, annulée sur erreur."""
        with self._sessions_ecriture() as session, session.begin():
            yield session

    @contextmanager
    def lecture(self) -> Iterator[Session]:
        """Transaction de lecture : rien n'est validé ; les objets lus restent utilisables."""
        with self._sessions_lecture() as session:
            yield session

    def fermer(self) -> None:
        self.moteur.dispose()
