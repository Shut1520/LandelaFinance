"""Calcul des agrégats du tableau de bord."""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.orm import Session


class TableauRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def patrimoine(self) -> list[tuple[str, int]]:
        return [(r.devise_code, int(r.patrimoine_mineur)) for r in self.s.execute(text(
            "SELECT devise_code, COALESCE(CAST(SUM(patrimoine_mineur) AS BIGINT), 0) AS patrimoine_mineur "
            "FROM v_patrimoine_devise GROUP BY devise_code ORDER BY devise_code"
        )).mappings()]

    def soldes_par_type(self) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT devise_code, disponible_mineur, epargne_mineur "
            "FROM v_patrimoine_devise ORDER BY devise_code"
        )).mappings()]

    def revenus(self, debut: str, fin: str) -> list[tuple[str, int]]:
        return [(r.devise_code, int(r.total)) for r in self.s.execute(text(
            "SELECT o.devise_code, CAST(SUM(o.montant_mineur) AS BIGINT) AS total "
            "FROM operation o JOIN revenu r ON r.operation_id=o.id "
            "WHERE o.type_operation='REVENU' AND o.statut='ACTIVE' "
            "AND substr(o.date_operation,1,10)>=:debut AND substr(o.date_operation,1,10)<=:fin "
            "GROUP BY o.devise_code"
        ), {"debut": debut, "fin": fin}).mappings()]

    def depenses(self, debut: str, fin: str) -> list[tuple[str, int]]:
        # Dépenses nettes des remboursements (EF-RE-006, décision D-AN-5) :
        # le champ exposé s'appelle depenses_nettes, comme ANA-01/RAP-01.
        return [(r.devise_code, int(r.total)) for r in self.s.execute(text(
            "SELECT o.devise_code, CAST(SUM(vdn.net_mineur) AS BIGINT) AS total "
            "FROM operation o JOIN depense d ON d.operation_id=o.id "
            "JOIN v_depense_nette vdn ON vdn.depense_id=d.operation_id "
            "WHERE o.type_operation='DEPENSE' AND o.statut='ACTIVE' "
            "AND substr(o.date_operation,1,10)>=:debut AND substr(o.date_operation,1,10)<=:fin "
            "GROUP BY o.devise_code"
        ), {"debut": debut, "fin": fin}).mappings()]

    def repartition(self, debut: str, fin: str) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT c.id AS categorie_id, c.nom AS categorie, o.devise_code, "
            "CAST(SUM(vdn.net_mineur) AS BIGINT) AS montant_mineur "
            "FROM operation o JOIN depense d ON d.operation_id=o.id "
            "JOIN categorie c ON c.id=d.categorie_id "
            "JOIN v_depense_nette vdn ON vdn.depense_id=d.operation_id "
            "WHERE o.type_operation='DEPENSE' AND o.statut='ACTIVE' "
            "AND substr(o.date_operation,1,10)>=:debut AND substr(o.date_operation,1,10)<=:fin "
            "GROUP BY c.id,c.nom,o.devise_code "
            "ORDER BY montant_mineur DESC,c.nom"
        ), {"debut": debut, "fin": fin}).mappings()]

    def evolution(self, debut: str, fin: str) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT substr(o.date_operation,1,10) AS date, "
            "o.devise_code, o.type_operation, "
            "CAST(SUM(CASE WHEN o.type_operation='DEPENSE' THEN vdn.net_mineur ELSE o.montant_mineur END) AS BIGINT) AS montant_mineur "
            "FROM operation o "
            "LEFT JOIN depense d ON d.operation_id=o.id "
            "LEFT JOIN v_depense_nette vdn ON vdn.depense_id=d.operation_id "
            "WHERE o.statut='ACTIVE' AND o.type_operation IN ('REVENU','DEPENSE') "
            "AND substr(o.date_operation,1,10)>=:debut AND substr(o.date_operation,1,10)<=:fin "
            "GROUP BY date,o.devise_code,o.type_operation "
            "ORDER BY date"
        ), {"debut": debut, "fin": fin}).mappings()]

    def a_qualifier(self) -> int:
        return int(self.s.execute(text(
            "SELECT COUNT(*) FROM operation WHERE type_operation='INCONNU' AND statut='ACTIVE'"
        )).scalar_one())
