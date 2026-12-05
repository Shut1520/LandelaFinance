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

HOTE = "127.0.0.1"  # AR-03 : écoute locale uniquement
PORT_DEFAUT = 8000
PORT_FRONTEND_DEV = 5173


def _origines_autorisees(port: int) -> tuple[str, ...]:
    ports = (port, PORT_FRONTEND_DEV)
    return tuple(f"http://{hote}:{p}" for p in ports for hote in ("127.0.0.1", "localhost"))


@dataclass(frozen=True)
class Config:
    data_dir: Path
    port: int = PORT_DEFAUT
    origines_autorisees: tuple[str, ...] = field(default_factory=tuple)
    cookie_secure: bool = False  # HTTP local : le cookie ne peut pas exiger HTTPS

    @property
    def db_path(self) -> Path:
        return self.data_dir / "fintrack.db"

    @property
    def logs_dir(self) -> Path:
        return self.data_dir / "journaux"

    @property
    def sauvegardes_dir(self) -> Path:
        return self.data_dir / "sauvegardes"


def charger_config() -> Config:
    data_dir = Path(os.environ.get("FINTRACK_DATA_DIR", BACKEND_DIR / "data")).resolve()
    port = int(os.environ.get("FINTRACK_PORT", PORT_DEFAUT))
    return Config(data_dir=data_dir, port=port, origines_autorisees=_origines_autorisees(port))
