"""Catégories et qualification (CAT-01 à CAT-05)."""
from __future__ import annotations

from app.core.database import BaseDonnees
from app.core.errors import ErreurMetier, non_trouve, validation
from app.repositories.categories import CategorieRepository
from app.repositories.historique import HistoriqueRepository
from app.models.referentiel import Categorie, Depense, Operation
from app.core.money import ecrire_montant
from app.repositories.parametres import DeviseRepository
from app.schemas.categories import CategorieSortie


ENTITE = "categorie"


def _nom_valide(nom: str) -> str:
    nom = " ".join(nom.split())
    if not nom:
        raise validation("Le nom de la catégorie est obligatoire.", "nom")
    if len(nom) > 100:
        raise validation("Le nom de la catégorie ne doit pas dépasser 100 caractères.", "nom")
    return nom


def _sortie(categorie) -> CategorieSortie:
    return CategorieSortie(
        id=categorie.id,
        nom=categorie.nom,
        sens=categorie.sens,
        personnalisee=bool(categorie.personnalisee),
        active=bool(categorie.active),
    )


class ServiceCategories:
    def __init__(self, db: BaseDonnees) -> None:
        self.db = db

    def lister(self, sens: str | None, active: bool | None) -> list[CategorieSortie]:
        with self.db.lecture() as s:
            return [_sortie(c) for c in CategorieRepository(s).lister(sens=sens, active=active)]

    def _categorie(self, s, categorie_id: int):
        categorie = CategorieRepository(s).lire(categorie_id)
        if categorie is None:
            raise non_trouve("Catégorie", categorie_id)
        return categorie

    def creer(self, nom: str, sens: str) -> CategorieSortie:
        nom = _nom_valide(nom)
        with self.db.ecriture() as s:
            depot = CategorieRepository(s)
            if depot.nom_pris(nom, sens):
                raise validation("Une catégorie porte déjà ce nom pour ce sens.", "nom")
            categorie = depot.creer(nom, sens)
            HistoriqueRepository(s).journaliser(
                "CREATION", ENTITE, categorie.id, nouvelle={"nom": categorie.nom, "sens": categorie.sens}
            )
            return _sortie(categorie)

    def modifier(self, categorie_id: int, nom: str) -> CategorieSortie:
        nom = _nom_valide(nom)
        with self.db.ecriture() as s:
            depot = CategorieRepository(s)
            categorie = self._categorie(s, categorie_id)
            if not categorie.personnalisee:
                raise ErreurMetier("REQUETE_REFUSEE", "Les catégories par défaut ne peuvent pas être renommées.")
            if depot.nom_pris(nom, categorie.sens, sauf_id=categorie.id):
                raise validation("Une catégorie porte déjà ce nom pour ce sens.", "nom")
            ancienne = categorie.nom
            categorie.nom = nom
            depot.actualiser(categorie)
            HistoriqueRepository(s).journaliser(
                "MODIFICATION", ENTITE, categorie.id,
                ancienne={"nom": ancienne}, nouvelle={"nom": categorie.nom}
            )
            return _sortie(categorie)

    def desactiver(self, categorie_id: int) -> CategorieSortie:
        with self.db.ecriture() as s:
            depot = CategorieRepository(s)
            categorie = self._categorie(s, categorie_id)
            if not categorie.personnalisee:
                raise ErreurMetier("REQUETE_REFUSEE", "Les catégories par défaut ne peuvent pas être désactivées.")
            if categorie.active:
                categorie.active = 0
                depot.actualiser(categorie)
                HistoriqueRepository(s).journaliser(
                    "DESACTIVATION", ENTITE, categorie.id,
                    ancienne={"active": True}, nouvelle={"active": False}
                )
            return _sortie(categorie)

    def reactiver(self, categorie_id: int) -> CategorieSortie:
        with self.db.ecriture() as s:
            depot = CategorieRepository(s)
            categorie = self._categorie(s, categorie_id)
            if not categorie.personnalisee:
                raise ErreurMetier("REQUETE_REFUSEE", "Les catégories par défaut ne peuvent pas être réactivées.")
            if not categorie.active:
                categorie.active = 1
                depot.actualiser(categorie)
                HistoriqueRepository(s).journaliser(
                    "MODIFICATION", ENTITE, categorie.id,
                    ancienne={"active": False}, nouvelle={"active": True}
                )
            return _sortie(categorie)

    def qualifier_depense(self, depense_id: int, nature: str) -> dict:
        with self.db.ecriture() as s:
            operation = s.get(Operation, depense_id)
            depense = s.get(Depense, depense_id)
            if operation is None or depense is None or operation.type_operation != "DEPENSE":
                raise non_trouve("Dépense", depense_id)
            if operation.statut != "ACTIVE":
                raise ErreurMetier("OPERATION_ANNULEE", "Cette dépense est annulée : elle ne peut plus être qualifiée.")

            ancienne_nature = depense.nature
            depense.nature = nature
            s.flush()
            s.refresh(depense)

            categorie = s.get(Categorie, depense.categorie_id)
            devise = DeviseRepository(s).toutes().get(operation.devise_code)
            decimales = devise.decimales if devise is not None else 2
            montant = ecrire_montant(operation.montant_mineur, decimales)

            HistoriqueRepository(s).journaliser(
                "QUALIFICATION", "depense", depense_id,
                ancienne={"nature": ancienne_nature},
                nouvelle={"nature": nature},
            )

            return {
                "operation": {
                    "id": operation.id,
                    "type_operation": operation.type_operation,
                    "date_operation": operation.date_operation,
                    "description": operation.description,
                    "montant": {"montant": montant, "devise": operation.devise_code},
                    "statut": operation.statut,
                    "categorie": _sortie(categorie) if categorie is not None else None,
                    "nature": depense.nature,
                    "cree_le": operation.cree_le,
                    "annule_le": operation.annule_le,
                    "motif_annulation": operation.motif_annulation,
                },
                "mouvements": [],
                "paiements": [],
                "allocations": [],
                "liens": [],
            }
