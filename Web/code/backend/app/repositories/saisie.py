"""Requêtes atomiques de saisie des opérations."""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.orm import Session


class SaisieRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def compte(self, compte_id: int) -> tuple | None:
        ligne = self.s.execute(text(
            "SELECT id, nom, actif FROM compte WHERE id = :id"
        ), {"id": compte_id}).mappings().first()
        return None if ligne is None else tuple(ligne)

    def tient(self, compte_id: int, devise: str) -> bool:
        return self.s.execute(text(
            "SELECT 1 FROM compte_devise WHERE compte_id = :compte AND devise_code = :devise"
        ), {"compte": compte_id, "devise": devise}).first() is not None

    def solde(self, compte_id: int, devise: str) -> int:
        ligne = self.s.execute(text(
            "SELECT solde_mineur FROM v_solde_compte WHERE compte_id = :compte AND devise_code = :devise"
        ), {"compte": compte_id, "devise": devise}).first()
        return 0 if ligne is None else int(ligne[0])

    def categorie(self, categorie_id: int) -> dict | None:
        ligne = self.s.execute(text(
            "SELECT id, nom, sens, personnalisee, active FROM categorie WHERE id = :id"
        ), {"id": categorie_id}).mappings().first()
        return None if ligne is None else dict(ligne)

    def operation(self, operation_id: int) -> dict | None:
        ligne = self.s.execute(text(
            "SELECT id, type_operation, date_operation, description, note, montant_mineur, "
            "devise_code, statut, cree_le, annule_le, motif_annulation "
            "FROM operation WHERE id = :id"
        ), {"id": operation_id}).mappings().first()
        return None if ligne is None else dict(ligne)

    def mouvements(self, operation_id: int) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT id, compte_id, montant_mineur, devise_code, date_valeur "
            "FROM mouvement_compte WHERE operation_id = :id ORDER BY id"
        ), {"id": operation_id}).mappings()]
