"""Tables compte et compte_devise (schema.sql §1)."""
from __future__ import annotations

from sqlalchemy import FetchedValue, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class Compte(Base):
    __tablename__ = "compte"

    id: Mapped[int] = mapped_column(primary_key=True)
    nom: Mapped[str]
    type_compte: Mapped[str]
    est_epargne: Mapped[int] = mapped_column(server_default=FetchedValue())
    actif: Mapped[int] = mapped_column(server_default=FetchedValue())
    cree_le: Mapped[str] = mapped_column(server_default=FetchedValue())
    desactive_le: Mapped[str | None]
    devises: Mapped[list[CompteDevise]] = relationship(
        back_populates="compte", order_by="CompteDevise.id", lazy="selectin",
    )


class CompteDevise(Base):
    __tablename__ = "compte_devise"

    id: Mapped[int] = mapped_column(primary_key=True)
    compte_id: Mapped[int] = mapped_column(ForeignKey("compte.id"))
    devise_code: Mapped[str] = mapped_column(ForeignKey("devise.code"))
    solde_initial_mineur: Mapped[int]
    cree_le: Mapped[str] = mapped_column(server_default=FetchedValue())
    compte: Mapped[Compte] = relationship(back_populates="devises")
