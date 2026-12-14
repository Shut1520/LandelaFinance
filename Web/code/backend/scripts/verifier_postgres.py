"""Vérifie la connexion PostgreSQL de la version web (M0).

Usage, depuis Web/code/backend (PostgreSQL démarré par `docker compose up -d`) :

    .venv/Scripts/python scripts/verifier_postgres.py

Le script lit `FINTRACK_DATABASE_URL`, ouvre une connexion avec le driver
psycopg 3 et affiche la version du serveur. Code de sortie 1 si la variable
manque ou si la connexion échoue.
"""
from __future__ import annotations

import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parents[1]
if str(RACINE) not in sys.path:
    sys.path.insert(0, str(RACINE))

from sqlalchemy import create_engine, text  # noqa: E402
from sqlalchemy.exc import SQLAlchemyError  # noqa: E402

from app.core.config import charger_config  # noqa: E402


def main() -> int:
    config = charger_config()
    if config.database_url is None:
        print("FINTRACK_DATABASE_URL n'est pas défini.", file=sys.stderr)
        return 1

    moteur = create_engine(config.database_url, hide_parameters=True)
    try:
        with moteur.connect() as connexion:
            version = connexion.execute(text("SELECT version()")).scalar_one()
    except SQLAlchemyError as erreur:
        print(f"Connexion PostgreSQL échouée : {erreur}", file=sys.stderr)
        return 1
    finally:
        moteur.dispose()

    print(f"Connexion PostgreSQL réussie : {version}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
