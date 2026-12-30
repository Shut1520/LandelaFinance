"""Accès centralisé à la base SQLite (AR-05, AR-06, AR-07, AR-08, AR-19).

- schema.sql est la source de vérité : la base n'est jamais créée par create_all.
- La version du schéma est dans PRAGMA user_version ; les évolutions passent
  par des scripts numérotés dans database/migrations (NNN_description.sql).
- Pragmas à chaque connexion : clés étrangères, WAL, synchronous FULL, busy_timeout.
- Une écriture = une transaction BEGIN IMMEDIATE ; une lecture = BEGIN simple.
"""
from __future__ import annotations

import os
import re
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

from sqlalchemy import URL, Engine, create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import MIGRATIONS_DIR, SCHEMA_PATH
from app.core.database_postgres import DatabasePostgres

VERSION_SCHEMA_INITIAL = 1
VERSION_SCHEMA_COURANTE = 8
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
        self._brancher()

    def _brancher(self) -> None:
        """(Re)crée le moteur et les fabriques de sessions sur db_path."""
        self.moteur = _creer_moteur(self.db_path)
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

    # ---------- sauvegarde et restauration de fichier (L4-SA) ----------

    def sauvegarder_vers(self, destination: Path) -> None:
        """Copie en ligne cohérente de la base vers destination (API backup de SQLite).

        Fonctionne moteur ouvert, sans arrêter l'application ; le fichier produit
        est autonome (journal inclus selon le mode WAL de la source).
        """
        destination.parent.mkdir(parents=True, exist_ok=True)
        with self.moteur.connect() as conn:
            brut = conn.connection.driver_connection
            cible = sqlite3.connect(str(destination))
            try:
                brut.backup(cible)
            finally:
                cible.close()

    @staticmethod
    def verifier_fichier(chemin: Path) -> int:
        """Contrôle un fichier de sauvegarde ; renvoie sa version de schéma.

        Lève ValueError si le fichier est illisible, si `integrity_check` ou
        `foreign_key_check` échoue, ou si la version de schéma est absente.
        """
        if not chemin.is_file():
            raise ValueError("Fichier de sauvegarde absent.")
        try:
            connexion = sqlite3.connect(f"file:{chemin.as_posix()}?mode=ro", uri=True)
        except sqlite3.Error as erreur:
            raise ValueError(f"Fichier illisible : {erreur}") from erreur
        try:
            connexion.execute("PRAGMA foreign_keys = ON")
            resultat = connexion.execute("PRAGMA integrity_check").fetchone()
            if resultat is None or resultat[0] != "ok":
                raise ValueError("Contrôle d'intégrité en échec.")
            if connexion.execute("PRAGMA foreign_key_check").fetchone() is not None:
                raise ValueError("Violations de clés étrangères détectées.")
            version = int(connexion.execute("PRAGMA user_version").fetchone()[0])
            if version < 1:
                raise ValueError("Version de schéma absente.")
            return version
        except sqlite3.Error as erreur:
            raise ValueError(f"Fichier illisible : {erreur}") from erreur
        finally:
            connexion.close()

    def remplacer_par(self, source: Path) -> None:
        """Remplace le fichier de la base par source (copie), puis rouvre et migre.

        Aucune session ne doit être ouverte pendant l'appel. Le checkpoint WAL
        précède la fermeture ; les fichiers latéraux (-wal, -shm, -journal) sont
        retirés avant le remplacement atomique (os.replace, même volume).
        """
        with self.moteur.connect() as conn:
            conn.exec_driver_sql("PRAGMA wal_checkpoint(TRUNCATE)")
        self.fermer()
        for suffixe in ("-wal", "-shm", "-journal"):
            laterale = self.db_path.with_name(self.db_path.name + suffixe)
            try:
                laterale.unlink(missing_ok=True)
            except OSError:
                pass
        temporaire = self.db_path.with_name(self.db_path.name + ".restauration-tmp")
        temporaire.write_bytes(source.read_bytes())
        os.replace(temporaire, self.db_path)
        self._brancher()
        self.initialiser()


def _migrations_disponibles() -> list[tuple[int, Path]]:
    if not MIGRATIONS_DIR.exists():
        return []
    trouvees = []
    for chemin in MIGRATIONS_DIR.iterdir():
        m = _MIGRATION_RE.match(chemin.name)
        if m:
            trouvees.append((int(m.group(1)), chemin))
    return sorted(trouvees)


BaseDonnees = Database | DatabasePostgres
