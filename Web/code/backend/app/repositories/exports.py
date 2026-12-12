"""Lignes de l'export CSV des transactions (EXP-01)."""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.orm import Session


class ExportsRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def transactions(self, filtre: dict) -> list[dict]:
        """Opérations filtrées avec compte, catégorie, nature et tiers lisibles.

        Le compte est celui du premier mouvement de l'opération ; la catégorie et
        la nature viennent de la ligne revenu ou dépense ; le tiers, quand il
        existe (revenus), est joint en lecture seule.
        """
        conditions = ["1=1"]
        params: dict = {}
        if filtre["debut"] is not None:
            conditions.append("substr(o.date_operation,1,10)>=:debut")
            params["debut"] = filtre["debut"]
        if filtre["fin"] is not None:
            conditions.append("substr(o.date_operation,1,10)<=:fin")
            params["fin"] = filtre["fin"]
        if filtre["compte_id"] is not None:
            conditions.append(
                "EXISTS (SELECT 1 FROM mouvement_compte m WHERE m.operation_id=o.id AND m.compte_id=:compte)"
            )
            params["compte"] = filtre["compte_id"]
        if filtre["categorie_id"] is not None:
            conditions.append(
                "(EXISTS (SELECT 1 FROM revenu r WHERE r.operation_id=o.id AND r.categorie_id=:categorie) "
                "OR EXISTS (SELECT 1 FROM depense d WHERE d.operation_id=o.id AND d.categorie_id=:categorie))"
            )
            params["categorie"] = filtre["categorie_id"]
        if filtre["type_operation"] is not None:
            conditions.append("o.type_operation=:type_operation")
            params["type_operation"] = filtre["type_operation"]
        if filtre["statut"] is not None:
            conditions.append("o.statut=:statut")
            params["statut"] = filtre["statut"]

        requete = (
            "SELECT o.id, o.date_operation, o.type_operation, o.statut, o.description, "
            "o.montant_mineur, o.devise_code, "
            "(SELECT c.nom FROM mouvement_compte m JOIN compte c ON c.id=m.compte_id "
            "WHERE m.operation_id=o.id ORDER BY m.id LIMIT 1) AS compte, "
            "COALESCE(cr.nom, cd.nom) AS categorie, "
            "COALESCE(o_rev.nature, o_dep.nature) AS nature, "
            "t.nom AS tiers "
            "FROM operation o "
            "LEFT JOIN revenu o_rev ON o_rev.operation_id=o.id "
            "LEFT JOIN depense o_dep ON o_dep.operation_id=o.id "
            "LEFT JOIN categorie cr ON cr.id=o_rev.categorie_id "
            "LEFT JOIN categorie cd ON cd.id=o_dep.categorie_id "
            "LEFT JOIN tiers t ON t.id=o_rev.tiers_id "
            "WHERE " + " AND ".join(conditions) +
            " ORDER BY o.date_operation, o.id"
        )
        return [dict(r) for r in self.s.execute(text(requete), params).mappings()]
