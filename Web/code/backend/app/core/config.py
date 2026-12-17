"""Configuration de FinTrack (AR-18).

Toutes les valeurs viennent de variables d'environnement, avec des défauts
adaptés au développement local. Aucune donnée n'est stockée dans le dépôt.
"""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[2]
SCHEMA_PATH = BACKEND_DIR / "database" / "schema.sql"
MIGRATIONS_DIR = BACKEND_DIR / "database" / "migrations"
# Version web : schéma et migrations PostgreSQL (M1/M2).
SCHEMA_POSTGRES_PATH = BACKEND_DIR / "database" / "schema_postgres.sql"
MIGRATIONS_POSTGRES_DIR = BACKEND_DIR / "database" / "migrations_postgres"
FRONTEND_DIST_DEFAUT = BACKEND_DIR.parent / "frontend" / "dist"

HOTE = "127.0.0.1"  # AR-03 : écoute locale uniquement
PORT_DEFAUT = 8000
PORT_FRONTEND_DEV = 5173

# Version web : PostgreSQL uniquement (M0). SQLAlchemy utilise le driver psycopg 3.
PREFIXE_POSTGRES = "postgresql+psycopg://"


HOTES_LOCAUX = ("127.0.0.1", "localhost")


def _url_postgres(valeur: str | None) -> str | None:
    """Normalise l'URL PostgreSQL de la version web et refuse tout autre moteur.

    `postgresql://` et `postgres://` sont réécrits vers le driver psycopg 3 pour
    éviter de dépendre de psycopg2 ; une URL MySQL/SQLite est refusée.
    """
    if valeur is None or not valeur.strip():
        return None
    url = valeur.strip()
    if url.startswith(PREFIXE_POSTGRES):
        return url
    if url.startswith(("postgresql://", "postgres://")):
        return PREFIXE_POSTGRES + url.split("://", 1)[1]
    raise ValueError(
        "FINTRACK_DATABASE_URL doit être une URL PostgreSQL "
        "(postgresql+psycopg://utilisateur:mot_de_passe@hote:5432/base)."
    )


def _origines_autorisees(port: int, dev: bool = False) -> tuple[str, ...]:
    """Origine de l'application ; celle du serveur Vite seulement en développement (FINTRACK_DEV=1)."""
    ports = (port, PORT_FRONTEND_DEV) if dev else (port,)
    return tuple(f"http://{hote}:{p}" for p in ports for hote in HOTES_LOCAUX)


@dataclass(frozen=True)
class Config:
    data_dir: Path
    # Version web : PostgreSQL uniquement (M0). repr=False : l'URL peut contenir un mot de passe.
    database_url: str | None = field(default=None, repr=False)
    port: int = PORT_DEFAUT
    origines_autorisees: tuple[str, ...] = field(default_factory=tuple)
    cookie_secure: bool = False  # HTTP local : le cookie ne peut pas exiger HTTPS
    frontend_dir: Path | None = None  # frontend construit servi par FastAPI (AR-02)

    @property
    def db_path(self) -> Path:
        """Chemin SQLite transitoire (M0) ; supprimé au profit de `database_url` en M1."""
        return self.data_dir / "fintrack.db"

    @property
    def utilise_postgres(self) -> bool:
        return self.database_url is not None

    @property
    def logs_dir(self) -> Path:
        return self.data_dir / "journaux"

    @property
    def sauvegardes_dir(self) -> Path:
        return self.data_dir / "sauvegardes"


def charger_config() -> Config:
    data_dir = Path(os.environ.get("FINTRACK_DATA_DIR", BACKEND_DIR / "data")).resolve()
    database_url = _url_postgres(os.environ.get("FINTRACK_DATABASE_URL"))
    port = int(os.environ.get("FINTRACK_PORT", PORT_DEFAUT))
    dev = os.environ.get("FINTRACK_DEV") == "1"
    frontend_dir = Path(os.environ.get("FINTRACK_FRONTEND_DIR", FRONTEND_DIST_DEFAUT)).resolve()
    return Config(
        data_dir=data_dir,
        database_url=database_url,
        port=port,
        origines_autorisees=_origines_autorisees(port, dev),
        frontend_dir=frontend_dir,
    )
