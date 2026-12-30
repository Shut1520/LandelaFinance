"""Dates : ISO 8601 en UTC dans la base et dans l'API."""
from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy.orm import Session


def maintenant_utc() -> datetime:
    return datetime.now(UTC).replace(microsecond=0)


def iso_utc(moment: datetime) -> str:
    if moment.tzinfo is None:
        raise ValueError("Date sans fuseau horaire : ambiguë.")
    return moment.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def lire_iso_utc(texte: str) -> datetime:
    return datetime.strptime(texte, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC)


def ecart_jours_sql(session: Session, a: str, b: str) -> str:
    """Écart dans le calendrier UTC ; les expressions SQL sont fournies par le code."""
    if session.get_bind().dialect.name == "postgresql":
        return f"ABS(CAST(substr({a}, 1, 10) AS DATE) - CAST(substr({b}, 1, 10) AS DATE))"
    return f"ABS(julianday(date({a})) - julianday(date({b})))"
