"""Dates : ISO 8601 en UTC dans la base et dans l'API."""
from __future__ import annotations

from datetime import UTC, datetime


def maintenant_utc() -> datetime:
    return datetime.now(UTC).replace(microsecond=0)


def iso_utc(moment: datetime) -> str:
    if moment.tzinfo is None:
        raise ValueError("Date sans fuseau horaire : ambiguë.")
    return moment.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def lire_iso_utc(texte: str) -> datetime:
    return datetime.strptime(texte, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=UTC)
