"""Provisionne une base dédiée, puis un accès que le testeur active par récupération."""
from __future__ import annotations

import argparse
import os
import secrets

import psycopg
from psycopg import sql
from sqlalchemy.engine import make_url

from app.core.beta import verifier_base_beta
from app.core.config import Config, InstanceBeta, _url_postgres, charger_config
from app.core.database_postgres import DatabasePostgres
from app.services.auth import ServiceAuth


def provisionner_base(url_admin: str, beta: InstanceBeta, mot_de_passe: str) -> None:
    if len(mot_de_passe) < 24:
        raise ValueError("Le mot de passe du rôle bêta doit contenir au moins 24 caractères.")
    url = _url_postgres(url_admin)
    if url is None:
        raise ValueError("Une URL d’administration PostgreSQL est requise.")
    nom = beta.nom_postgres
    identifiant = sql.Identifier(nom)
    with psycopg.connect(url.replace("postgresql+psycopg://", "postgresql://", 1), autocommit=True) as conn:
        conn.execute("SELECT pg_advisory_lock(63724, hashtext(%s))", (nom,))
        existe = conn.execute(
            "SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname=%s) "
            "OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname=%s)",
            (nom, nom),
        ).fetchone()
        if existe[0]:
            raise RuntimeError("La base ou le rôle existe déjà. Le provisionnement ne les remplace pas.")
        verifier = conn.pgconn.encrypt_password(mot_de_passe.encode(), nom.encode(), b"scram-sha-256").decode()
        conn.execute(sql.SQL("CREATE ROLE {} LOGIN NOINHERIT PASSWORD {}").format(
            identifiant, sql.Literal(verifier),
        ))
        try:
            conn.execute(sql.SQL("CREATE DATABASE {} OWNER {} ALLOW_CONNECTIONS false").format(
                identifiant, identifiant,
            ))
        except psycopg.Error:
            conn.execute(sql.SQL("DROP ROLE {}").format(identifiant))
            raise
        # Une base incomplètement provisionnée reste fermée aux connexions.
        conn.execute(sql.SQL("REVOKE ALL ON DATABASE {} FROM PUBLIC").format(identifiant))
        conn.execute(sql.SQL("ALTER DATABASE {} ALLOW_CONNECTIONS true").format(identifiant))


def provisionner_acces(config: Config, nom_utilisateur: str) -> str:
    if config.beta is None or config.database_url is None:
        raise ValueError("Le provisionnement d’accès nécessite une configuration bêta.")
    db = DatabasePostgres(config.database_url)
    try:
        verifier_base_beta(db, config.beta)
        db.initialiser()
        service = ServiceAuth(db)
        _, jeton, code = service.creer_acces(nom_utilisateur, secrets.token_urlsafe(32))
        service.deconnecter(jeton)
        return code
    finally:
        db.fermer()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    sous_commandes = parser.add_subparsers(dest="action", required=True)
    sous_commandes.add_parser("base", help="Créer le rôle et la base privée du testeur.")
    acces = sous_commandes.add_parser("acces", help="Créer l’accès sur une base privée existante.")
    acces.add_argument("nom_utilisateur")
    args = parser.parse_args()
    config = charger_config()
    if config.beta is None or config.database_url is None:
        parser.error("FINTRACK_BETA_ID, FINTRACK_BETA_ORIGIN et FINTRACK_DATABASE_URL sont requis.")
    if args.action == "base":
        admin = os.environ.get("FINTRACK_BETA_ADMIN_URL")
        if not admin:
            parser.error("FINTRACK_BETA_ADMIN_URL est requis pour créer la base.")
        provisionner_base(admin, config.beta, make_url(config.database_url).password or "")
    else:
        code = provisionner_acces(config, args.nom_utilisateur)
        print("Code d’activation à remettre au testeur par canal privé :")
        print(code)


if __name__ == "__main__":
    main()
