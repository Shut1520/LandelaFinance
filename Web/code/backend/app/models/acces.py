"""Tables d'accès : utilisateur, session, tentative_connexion (schema.sql §10)."""
from __future__ import annotations

from sqlalchemy import FetchedValue, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class Utilisateur(Base):
    __tablename__ = "utilisateur"

    id: Mapped[int] = mapped_column(primary_key=True)
    nom_utilisateur: Mapped[str]
    mot_de_passe_hash: Mapped[str]
    code_recuperation_hash: Mapped[str]
    cree_le: Mapped[str] = mapped_column(server_default=FetchedValue())


class SessionUtilisateur(Base):
    __tablename__ = "session"

    id: Mapped[int] = mapped_column(primary_key=True)
    utilisateur_id: Mapped[int] = mapped_column(ForeignKey("utilisateur.id"))
    jeton_hash: Mapped[str]
    debut: Mapped[str]
    derniere_activite: Mapped[str]
    fin: Mapped[str | None]


class TentativeConnexion(Base):
    __tablename__ = "tentative_connexion"

    id: Mapped[int] = mapped_column(primary_key=True)
    utilisateur_id: Mapped[int | None] = mapped_column(ForeignKey("utilisateur.id"))
    date_heure: Mapped[str]
    succes: Mapped[int]
    delai_impose_sec: Mapped[int] = mapped_column(default=0)
