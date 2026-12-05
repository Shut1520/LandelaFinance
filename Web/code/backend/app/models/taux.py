"""Table taux_change (schema.sql §1) : écrite seulement (triggers CI-17)."""
from __future__ import annotations

from sqlalchemy import FetchedValue
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class TauxChange(Base):
    __tablename__ = "taux_change"

    id: Mapped[int] = mapped_column(primary_key=True)
    devise_base: Mapped[str]
    devise_cible: Mapped[str]
    taux_x10000: Mapped[int]
    ancien_taux_x10000: Mapped[int | None]
    fixe_le: Mapped[str] = mapped_column(server_default=FetchedValue())
    motif: Mapped[str | None]
