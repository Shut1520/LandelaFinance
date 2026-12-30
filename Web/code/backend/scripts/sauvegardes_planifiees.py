"""Sauvegarde chaque instance bêta et transfère ses archives chiffrées vers S3."""

import json
import os
import subprocess
from datetime import UTC, datetime
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
from uuid import uuid4

from sqlalchemy.exc import SQLAlchemyError

from app.core.config import Config, InstanceBeta
from scripts.sauvegarder_postgres import sauvegarder


def main() -> int:
    try:
        instances = json.loads(os.environ["FINTRACK_BETA_BACKUPS"])
        stockage = os.environ["FINTRACK_BACKUP_S3_URI"].rstrip("/")
        endpoint = os.environ["FINTRACK_BACKUP_S3_ENDPOINT"]
        if not isinstance(instances, list) or not instances:
            raise ValueError
        if not stockage.startswith("s3://") or not urlsplit(stockage).netloc:
            raise ValueError
        if urlsplit(endpoint).scheme != "https" or not urlsplit(endpoint).hostname:
            raise ValueError
    except (KeyError, ValueError):
        print("Configuration des sauvegardes planifiées invalide.")
        return 1

    echecs = 0
    jour = datetime.now(UTC).strftime("%Y%m%dT%H%M%SZ")
    # Le processus AWS reçoit ses propres identifiants, sans les secrets des instances.
    env_s3 = os.environ.copy()
    env_s3.pop("FINTRACK_BETA_BACKUPS", None)
    for numero, instance in enumerate(instances, start=1):
        try:
            beta = InstanceBeta(instance["id"], instance["origin"])
            with TemporaryDirectory(prefix="landela-backup-") as dossier:
                config = Config(
                    data_dir=Path(dossier), database_url=instance["database_url"],
                    beta=beta, cookie_secure=True,
                )
                nom = f"{jour}-{uuid4().hex}.zip.gpg"
                archive = Path(dossier) / nom
                sauvegarder(config, archive, instance["phrase"])
                subprocess.run(
                    ["aws", "--endpoint-url", endpoint, "s3", "cp", str(archive),
                     f"{stockage}/{beta.identifiant}/{nom}", "--only-show-errors", "--no-progress"],
                    env=env_s3, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                    check=True, timeout=900,
                )
        except (KeyError, AttributeError, TypeError, ValueError, RuntimeError,
                OSError, SQLAlchemyError, subprocess.SubprocessError):
            # Les détails d'une erreur réseau ou SQL peuvent contenir des secrets.
            print(f"Sauvegarde {numero} sur {len(instances)} échouée.")
            echecs += 1
        else:
            print(f"Sauvegarde {numero} sur {len(instances)} envoyée.")
    return int(echecs > 0)


if __name__ == "__main__":
    raise SystemExit(main())
