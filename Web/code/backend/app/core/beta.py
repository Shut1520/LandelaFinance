"""Frontière PostgreSQL d’une instance bêta."""
from __future__ import annotations

from sqlalchemy import text

from app.core.config import InstanceBeta
from app.core.database_postgres import DatabasePostgres


def verifier_base_beta(db: DatabasePostgres, beta: InstanceBeta) -> None:
    """Vérifie l’identité et les droits réels avant toute migration applicative."""
    with db.moteur.connect() as conn:
        conforme = conn.execute(text("""
            SELECT d.datname = :nom AND r.rolname = :nom
                AND current_user = session_user AND current_schema() = 'public'
                AND d.datdba = r.oid
                AND r.rolcanlogin
                AND NOT (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole
                         OR r.rolreplication OR r.rolbypassrls)
                AND NOT EXISTS (
                    SELECT 1 FROM pg_auth_members m WHERE m.member = r.oid
                )
                AND NOT EXISTS (
                    SELECT 1
                    FROM aclexplode(COALESCE(d.datacl, acldefault('d', d.datdba))) a
                    WHERE a.privilege_type = 'CONNECT' AND a.grantee <> r.oid
                )
            FROM pg_database d
            JOIN pg_roles r ON r.rolname = current_user
            WHERE d.datname = current_database()
        """), {"nom": beta.nom_postgres}).scalar_one()
    if not conforme:
        raise RuntimeError("La base bêta doit être privée et détenue par le rôle dédié sans privilèges globaux.")
