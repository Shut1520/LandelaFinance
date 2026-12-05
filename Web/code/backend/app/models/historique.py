"""Table evenement_historique (schema.sql §9) : écrite seulement (triggers CI-17)."""
from __future__ import annotations

from sqlalchemy import FetchedValue
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class EvenementHistorique(Base):
    __tablename__ = "evenement_historique"

    id: Mapped[int] = mapped_column(primary_key=True)
    date_heure: Mapped[str] = mapped_column(server_default=FetchedValue())
    type_evenement: Mapped[str]
    entite_type: Mapped[str]
    entite_id: Mapped[int]
    operation_id: Mapped[int | None]
    ancienne_valeur: Mapped[str | None]
    nouvelle_valeur: Mapped[str | None]
    motif: Mapped[str | None]
