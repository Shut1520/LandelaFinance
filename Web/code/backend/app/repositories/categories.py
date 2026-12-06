"""Accès aux catégories de revenus et de dépenses."""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.referentiel import Categorie


class CategorieRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def lire(self, categorie_id: int) -> Categorie | None:
        return self.s.get(Categorie, categorie_id)

    def lister(self, sens: str | None, active: bool | None) -> list[Categorie]:
        requete = select(Categorie)
        if sens is not None:
            requete = requete.where(Categorie.sens == sens)
        if active is not None:
            requete = requete.where(Categorie.active == int(active))
        return list(self.s.scalars(requete.order_by(Categorie.sens, Categorie.id)))

    def nom_pris(self, nom: str, sens: str, sauf_id: int | None = None) -> bool:
        cible = nom.casefold()
        for identifiant, existant in self.s.execute(
            select(Categorie.id, Categorie.nom).where(Categorie.sens == sens)
        ):
            if identifiant != sauf_id and existant.casefold() == cible:
                return True
        return False

    def creer(self, nom: str, sens: str) -> Categorie:
        categorie = Categorie(nom=nom, sens=sens, personnalisee=1, active=1)
        self.s.add(categorie)
        self.s.flush()
        self.s.refresh(categorie)
        return categorie

    def actualiser(self, categorie: Categorie) -> Categorie:
        self.s.flush()
        self.s.refresh(categorie)
        return categorie
