"""Configuration de FinTrack (AR-18).

Toutes les valeurs viennent de variables d'environnement, avec des défauts
adaptés au développement local. Aucune donnée n'est stockée dans le dépôt.
"""
from __future__ import annotations

import os
import re
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import urlsplit

from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError

from app.core.auth import NOM_COOKIE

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
class InstanceBeta:
    """Identité d’une instance privée, identique dans le service et dans PostgreSQL."""

    identifiant: str
    origine: str

    def __post_init__(self) -> None:
        if not re.fullmatch(r"[a-z][a-z0-9_]{0,30}", self.identifiant):
            raise ValueError("FINTRACK_BETA_ID doit être un identifiant PostgreSQL court en minuscules.")
        url = urlsplit(self.origine)
        hote = url.hostname or ""
        if (
            self.origine != f"https://{hote}"
            or len(hote) > 253
            or not re.fullmatch(r"(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?", hote)
        ):
            raise ValueError("FINTRACK_BETA_ORIGIN doit être une origine HTTPS avec un nom DNS, sans chemin.")

    @property
    def hote(self) -> str:
        return self.origine.removeprefix("https://")

    @property
    def nom_postgres(self) -> str:
        return f"fintrack_beta_{self.identifiant}"

    def verifier_url(self, url: str | None) -> None:
        if not url:
            raise ValueError("Une instance bêta exige FINTRACK_DATABASE_URL.")
        try:
            cible = make_url(url)
        except ArgumentError:
            raise ValueError("URL PostgreSQL de l’instance bêta invalide.") from None
        if (
            cible.drivername != "postgresql+psycopg"
            or cible.database != self.nom_postgres
            or cible.username != self.nom_postgres
        ):
            raise ValueError("La base et le rôle PostgreSQL doivent correspondre à FINTRACK_BETA_ID.")


@dataclass(frozen=True)
class Config:
    data_dir: Path
    # Version web : PostgreSQL uniquement (M0). repr=False : l'URL peut contenir un mot de passe.
    database_url: str | None = field(default=None, repr=False)
    port: int = PORT_DEFAUT
    origines_autorisees: tuple[str, ...] = field(default_factory=tuple)
    cookie_secure: bool = False  # HTTP local : le cookie ne peut pas exiger HTTPS
    frontend_dir: Path | None = None  # frontend construit servi par FastAPI (AR-02)
    beta: InstanceBeta | None = None

    def __post_init__(self) -> None:
        if self.beta:
            self.beta.verifier_url(self.database_url)
            if not self.cookie_secure:
                raise ValueError("Une instance bêta exige des cookies Secure.")

    @property
    def nom_cookie(self) -> str:
        return f"__Host-{NOM_COOKIE}" if self.beta else NOM_COOKIE

    @property
    def db_path(self) -> Path:
        """Chemin de la base locale SQLite, utilisée sans URL PostgreSQL."""
        return self.data_dir / "fintrack.db"

    @property
    def utilise_postgres(self) -> bool:
        return self.database_url is not None

    @property
    def logs_dir(self) -> Path:
        dossier = self.data_dir / self.beta.nom_postgres if self.beta else self.data_dir
        return dossier / "journaux"

    @property
    def sauvegardes_dir(self) -> Path:
        return self.data_dir / "sauvegardes"


def charger_config() -> Config:
    data_dir = Path(os.environ.get("FINTRACK_DATA_DIR", BACKEND_DIR / "data")).resolve()
    database_url = _url_postgres(os.environ.get("FINTRACK_DATABASE_URL"))
    port = int(os.environ.get("FINTRACK_PORT", PORT_DEFAUT))
    dev = os.environ.get("FINTRACK_DEV") == "1"
    frontend_dir = Path(os.environ.get("FINTRACK_FRONTEND_DIR", FRONTEND_DIST_DEFAUT)).resolve()
    identifiant = os.environ.get("FINTRACK_BETA_ID")
    origine = os.environ.get("FINTRACK_BETA_ORIGIN")
    beta = None
    if identifiant is not None or origine is not None:
        if dev:
            raise ValueError("Le mode développement est incompatible avec une instance bêta.")
        beta = InstanceBeta(identifiant or "", origine or "")
    return Config(
        data_dir=data_dir,
        database_url=database_url,
        port=port,
        origines_autorisees=(beta.origine,) if beta else _origines_autorisees(port, dev),
        cookie_secure=beta is not None,
        frontend_dir=frontend_dir,
        beta=beta,
    )
