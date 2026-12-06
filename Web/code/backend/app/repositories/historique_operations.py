"""Lecture stable et filtre des opérations financières."""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.orm import Session


class HistoriqueOperationsRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def lire(self, operation_id: int) -> dict | None:
        ligne = self.s.execute(text(
            "SELECT id, type_operation, date_operation, description, note, montant_mineur, "
            "devise_code, statut, cree_le, annule_le, motif_annulation "
            "FROM operation WHERE id = :id"
        ), {"id": operation_id}).mappings().first()
        return None if ligne is None else dict(ligne)

    def lister(self, filtre: dict, limite: int) -> list[dict]:
        conditions = ["1=1"]
        params = {"limite": limite}
        if filtre["debut"] is not None:
            conditions.append("substr(o.date_operation, 1, 10) >= :debut")
            params["debut"] = filtre["debut"]
        if filtre["fin"] is not None:
            conditions.append("substr(o.date_operation, 1, 10) <= :fin")
            params["fin"] = filtre["fin"]
        if filtre["compte_id"] is not None:
            conditions.append("EXISTS (SELECT 1 FROM mouvement_compte m WHERE m.operation_id=o.id AND m.compte_id=:compte)")
            params["compte"] = filtre["compte_id"]
        if filtre["categorie_id"] is not None:
            conditions.append("(EXISTS (SELECT 1 FROM revenu r WHERE r.operation_id=o.id AND r.categorie_id=:categorie) "
                              "OR EXISTS (SELECT 1 FROM depense d WHERE d.operation_id=o.id AND d.categorie_id=:categorie))")
            params["categorie"] = filtre["categorie_id"]
        if filtre["type_operation"] is not None:
            conditions.append("o.type_operation = :type_operation")
            params["type_operation"] = filtre["type_operation"]
        if filtre["statut"] is not None:
            conditions.append("o.statut = :statut")
            params["statut"] = filtre["statut"]
        if filtre["devise"] is not None:
            conditions.append("o.devise_code = :devise")
            params["devise"] = filtre["devise"]
        if filtre["texte"] is not None:
            conditions.append("(lower(COALESCE(o.description,'')) LIKE :texte OR lower(COALESCE(o.note,'')) LIKE :texte)")
            params["texte"] = f"%{filtre['texte'].lower()}%"
        if filtre["montant_min"] is not None:
            conditions.append("o.montant_mineur >= :montant_min")
            params["montant_min"] = filtre["montant_min"]
        if filtre["montant_max"] is not None:
            conditions.append("o.montant_mineur <= :montant_max")
            params["montant_max"] = filtre["montant_max"]
        if filtre["nature"] is not None:
            conditions.append("(EXISTS (SELECT 1 FROM revenu r WHERE r.operation_id=o.id AND r.nature=:nature) "
                              "OR EXISTS (SELECT 1 FROM depense d WHERE d.operation_id=o.id AND d.nature=:nature))")
            params["nature"] = filtre["nature"]
        if filtre["apres_id"] is not None:
            conditions.append("o.id < :apres")
            params["apres"] = filtre["apres_id"]

        tri = "o.id DESC"
        if filtre["tri"] == "DATE_ASC":
            tri = "o.date_operation ASC, o.id ASC"
        elif filtre["tri"] == "DATE_DESC":
            tri = "o.date_operation DESC, o.id DESC"
        elif filtre["tri"] == "MONTANT_ASC":
            tri = "o.montant_mineur ASC, o.id ASC"
        elif filtre["tri"] == "MONTANT_DESC":
            tri = "o.montant_mineur DESC, o.id DESC"

        requete = (
            "SELECT o.* FROM operation o WHERE " + " AND ".join(conditions) +
            f" ORDER BY {tri} LIMIT :limite"
        )
        if filtre["apres_id"] is not None and filtre["tri"].startswith("DATE"):
            params["apres_date"] = filtre["apres_date"]
        return [dict(r) for r in self.s.execute(text(requete), params).mappings()]

    def mouvements(self, operation_id: int) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT id, compte_id, montant_mineur, devise_code, date_valeur "
            "FROM mouvement_compte WHERE operation_id=:id ORDER BY id"
        ), {"id": operation_id}).mappings()]

    def categorie(self, operation_id: int) -> dict | None:
        ligne = self.s.execute(text(
            "SELECT c.id,c.nom,c.sens,c.personnalisee,c.active "
            "FROM revenu r JOIN categorie c ON c.id=r.categorie_id WHERE r.operation_id=:id "
            "UNION ALL "
            "SELECT c.id,c.nom,c.sens,c.personnalisee,c.active "
            "FROM depense d JOIN categorie c ON c.id=d.categorie_id WHERE d.operation_id=:id"
        ), {"id": operation_id}).mappings().first()
        return None if ligne is None else dict(ligne)
