"""Archives PostgreSQL chiffrées et restauration hors ligne des instances bêta."""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
from datetime import UTC, datetime
from getpass import getpass
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import BadZipFile, ZipFile

from psycopg.conninfo import make_conninfo
from sqlalchemy import text
from sqlalchemy.engine import make_url

from app.core.beta import verifier_base_beta
from app.core.config import MIGRATIONS_POSTGRES_DIR, Config, charger_config
from app.core.database_postgres import DatabasePostgres, VERSION_SCHEMA_INITIAL, lister_migrations

FORMAT_ARCHIVE = 1
MANIFESTE = "manifeste.json"
DUMP = "base.dump"

GARDE_RESTAURATION = """
SET LOCAL lock_timeout = '15s';
SELECT pg_advisory_xact_lock(63723, hashtext(current_schema()::text));
DO $$
BEGIN
  IF current_schema() <> 'public'
     OR EXISTS (SELECT 1 FROM pg_class WHERE relnamespace = 'public'::regnamespace)
     OR EXISTS (SELECT 1 FROM pg_proc WHERE pronamespace = 'public'::regnamespace)
     OR EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace)
     OR EXISTS (
       SELECT 1 FROM pg_namespace
       WHERE nspname NOT IN ('public', 'information_schema') AND nspname !~ '^pg_'
     ) THEN
    RAISE EXCEPTION 'La restauration nécessite une base PostgreSQL bêta vide.';
  END IF;
END;
$$;
"""


def _outil(nom: str, variable: str) -> str:
    chemin = os.environ.get(variable) or shutil.which(nom)
    if not chemin or not Path(chemin).is_file():
        raise RuntimeError(f"{nom} est introuvable. Renseigner {variable} ou le PATH.")
    return chemin


def _executer(
    commande: list[str], *, env: dict[str, str] | None = None, entree: bytes | None = None,
    retourner_stdout: bool = False,
) -> bytes:
    # Les outils peuvent émettre des données de la base dans leurs diagnostics.
    # Garder ces données hors de la sortie CLI et des journaux d’exploitation.
    etapes = subprocess.run(
        commande, input=entree, capture_output=True, check=False, env=env,
    )
    if etapes.returncode:
        raise RuntimeError(f"{Path(commande[0]).stem} a échoué (code {etapes.returncode}).")
    return etapes.stdout if retourner_stdout else b""


def _connexion_client(url: str) -> tuple[str, dict[str, str]]:
    cible = make_url(url)
    url_options = cible.translate_connect_args(username="user", database="dbname")
    mot_de_passe = url_options.pop("password", None)
    if set(cible.query) & (set(url_options) | {"password", "passfile", "service"}):
        raise ValueError("Les paramètres de connexion PostgreSQL ne doivent pas redéfinir l’identité.")
    if any(not isinstance(valeur, str) for valeur in cible.query.values()):
        raise ValueError("Une seule valeur par option PostgreSQL est requise pour une archive.")
    # La chaîne publique passée en argument ne contient pas le mot de passe.
    dsn = make_conninfo(**url_options, **cible.query)
    env = {cle: val for cle, val in os.environ.items() if not cle.startswith("PG")}
    env["PGCONNECT_TIMEOUT"] = "10"
    env["PGCLIENTENCODING"] = "UTF8"
    if mot_de_passe is not None:
        env["PGPASSWORD"] = mot_de_passe
    return dsn, env


def _phrase(secret: str) -> bytes:
    if len(secret) < 24 or any(car in secret for car in "\r\n\0"):
        raise ValueError("Utiliser une phrase secrète aléatoire d’au moins 24 caractères sur une ligne.")
    return (secret + "\n").encode("utf-8")


def _gpg(source: Path, destination: Path, dossier: Path, secret: bytes, *, chiffrer: bool) -> None:
    repertoire = dossier / "gnupg"
    repertoire.mkdir(mode=0o700, exist_ok=True)
    gpg = _outil("gpg", "FINTRACK_GPG")
    gpg_msys = os.name == "nt" and Path(gpg).parent.parent.name.lower() == "usr"

    def chemin(fichier: Path) -> str:
        fichier = fichier.resolve()
        if gpg_msys and re.fullmatch(r"[A-Za-z]:", fichier.drive):
            return f"/{fichier.drive[0].lower()}/{fichier.relative_to(fichier.anchor).as_posix()}"
        return fichier.as_posix()

    operation = (
        ["--cipher-algo", "AES256", "--compress-algo", "none", "--symmetric"]
        if chiffrer else ["--decrypt"]
    )
    _executer([
        gpg, "--no-options", "--homedir", chemin(repertoire), "--batch", "--no-symkey-cache",
        "--pinentry-mode", "loopback", "--passphrase-fd", "0", "--output", chemin(destination),
        *operation, chemin(source),
    ], entree=secret)

def _schema_courant() -> int:
    return max((version for version, _ in lister_migrations(MIGRATIONS_POSTGRES_DIR)),
               default=VERSION_SCHEMA_INITIAL)


def _config_beta(config: Config) -> tuple[str, str]:
    if config.beta is None or config.database_url is None:
        raise ValueError("Configurer l’instance bêta et son URL PostgreSQL dédiée.")
    return config.beta.identifiant, config.database_url


def sauvegarder(config: Config, destination: Path, phrase: str) -> None:
    tester, url = _config_beta(config)
    secret = _phrase(phrase)
    if destination.exists():
        raise FileExistsError("Le fichier de sauvegarde existe déjà.")
    dsn, env = _connexion_client(url)
    db = DatabasePostgres(url)
    try:
        verifier_base_beta(db, config.beta)
        with TemporaryDirectory(prefix="landela-archive-") as travail:
            dossier = Path(travail)
            dump, contenu = dossier / DUMP, dossier / "contenu.zip"
            with db.moteur.begin() as conn:
                conn.exec_driver_sql("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")
                version = conn.execute(text("SELECT max(version) FROM public.schema_version")).scalar_one()
                if version != _schema_courant():
                    raise RuntimeError("Le schéma source doit être à la version courante de l’application.")
                if conn.execute(text("SELECT count(*) FROM public.utilisateur")).scalar_one() != 1:
                    raise RuntimeError("Le compte du testeur doit être provisionné avant la sauvegarde.")
                instantane = conn.execute(text("SELECT pg_export_snapshot()")).scalar_one()
                _executer([
                    _outil("pg_dump", "FINTRACK_PG_DUMP"), "--no-password", "--format=custom",
                    "--encoding=UTF8", "--schema=public", "--exclude-table-data=public.session",
                    "--no-owner", "--no-privileges", "--lock-wait-timeout=15s",
                    "--snapshot", instantane, "--dbname", dsn, "--file", str(dump),
                ], env=env)
            with ZipFile(contenu, "w", allowZip64=True) as zippe:
                zippe.writestr(MANIFESTE, json.dumps({
                    "format": FORMAT_ARCHIVE, "testeur": tester, "schema": version,
                    "date_utc": datetime.now(UTC).isoformat(),
                }))
                zippe.write(dump, DUMP)
            # Publier uniquement le résultat entièrement chiffré, sans écraser une archive.
            with TemporaryDirectory(prefix=".landela-chiffre-", dir=destination.parent) as publication:
                chiffre = Path(publication) / "archive.gpg"
                _gpg(contenu, chiffre, dossier, secret, chiffrer=True)
                os.link(chiffre, destination)
    finally:
        db.fermer()


def _extraire(contenu: Path, dump: Path, testeur: str) -> int:
    try:
        with ZipFile(contenu) as zippe:
            if sorted(zippe.namelist()) != sorted((MANIFESTE, DUMP)) or zippe.getinfo(MANIFESTE).file_size > 4096:
                raise ValueError("Structure d’archive LandelaFinance invalide.")
            manifeste = json.loads(zippe.read(MANIFESTE))
            if not isinstance(manifeste, dict) or manifeste.get("format") != FORMAT_ARCHIVE:
                raise ValueError("Format d’archive LandelaFinance incompatible.")
            if manifeste.get("testeur") != testeur:
                raise ValueError("Cette archive appartient à un autre testeur.")
            version = manifeste.get("schema")
            if type(version) is not int or not VERSION_SCHEMA_INITIAL <= version <= _schema_courant():
                raise ValueError("Version de schéma de l’archive incompatible.")
            with zippe.open(DUMP) as source, dump.open("wb") as cible:
                shutil.copyfileobj(source, cible)
    except (BadZipFile, UnicodeError, json.JSONDecodeError) as erreur:
        raise ValueError("Archive LandelaFinance illisible.") from erreur
    return version


def restaurer(config: Config, archive: Path, phrase: str) -> None:
    tester, url = _config_beta(config)
    secret = _phrase(phrase)
    dsn, env = _connexion_client(url)
    db = DatabasePostgres(url)
    try:
        verifier_base_beta(db, config.beta)
        with TemporaryDirectory(prefix="landela-restauration-") as travail:
            dossier = Path(travail)
            contenu, dump = dossier / "contenu.zip", dossier / DUMP
            _gpg(archive, contenu, dossier, secret, chiffrer=False)
            version = _extraire(contenu, dump, tester)
            pg_restore = _outil("pg_restore", "FINTRACK_PG_RESTORE")
            inventaire = _executer([pg_restore, "--list", str(dump)], retourner_stdout=True).decode("utf-8")
            # La base issue du provisionnement possède déjà son schéma public.
            inventaire = re.sub(r"^\d+;\s+\d+\s+\d+\s+SCHEMA\s+-\s+public\s+[^\r\n]*", "", inventaire,
                                flags=re.MULTILINE)
            liste, donnees = dossier / "inventaire.txt", dossier / "restaurer.sql"
            liste.write_text(inventaire, encoding="utf-8")
            _executer([
                pg_restore, "--schema=public", "--no-owner", "--no-privileges", "--no-tablespaces",
                "--use-list", str(liste), "--file", str(donnees), str(dump),
            ])
            garde, controle = dossier / "avant.sql", dossier / "apres.sql"
            garde.write_text(GARDE_RESTAURATION, encoding="utf-8")
            controle.write_text(f"""
DO $$
BEGIN
  IF (SELECT max(version) FROM public.schema_version) IS DISTINCT FROM {version}
     OR (SELECT count(*) FROM public.utilisateur) <> 1
     OR EXISTS (SELECT 1 FROM public.session) THEN
    RAISE EXCEPTION 'La base restaurée ne satisfait pas les contrôles d’intégrité de la bêta.';
  END IF;
END;
$$;
""", encoding="utf-8")
            # Les contrôles et la restauration sont dans la même transaction PostgreSQL.
            _executer([
                _outil("psql", "FINTRACK_PSQL"), "--no-psqlrc", "--no-password", "--single-transaction",
                "--set", "ON_ERROR_STOP=1", "--dbname", dsn,
                "--file", str(garde), "--file", str(donnees), "--file", str(controle),
            ], env=env)
    finally:
        db.fermer()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("sauvegarder", "restaurer"))
    parser.add_argument("archive", type=Path, help="Chemin de l’archive chiffrée.")
    parser.add_argument("--phrase-fichier", type=Path, help="Secret injecté par le gestionnaire de secrets.")
    args = parser.parse_args()
    try:
        config = charger_config()
        phrase = (args.phrase_fichier.read_text(encoding="utf-8").rstrip("\r\n") if args.phrase_fichier
                  else getpass("Phrase secrète de l’archive : "))
        action = sauvegarder if args.action == "sauvegarder" else restaurer
        action(config, args.archive, phrase)
    except (ValueError, RuntimeError, OSError) as erreur:
        parser.exit(1, f"{erreur}\n")
    print("Sauvegarde terminée." if args.action == "sauvegarder" else "Restauration terminée.")


if __name__ == "__main__":
    main()
