"""Requêtes de la saisie avancée : paiements, opérations « À qualifier », doublons."""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.utils.temps import ecart_jours_sql


class SaisieAvanceeRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def paiements(self, depense_id: int) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT id, depense_id, date_paiement, montant_mineur FROM paiement "
            "WHERE depense_id = :id ORDER BY date_paiement, id"
        ), {"id": depense_id}).mappings()]

    def a_qualifier_lister(self, apres_id: int | None, limite: int) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT o.id, o.type_operation, o.date_operation, o.description, o.montant_mineur, "
            "o.devise_code, o.statut, o.cree_le, o.annule_le, o.motif_annulation, "
            "m.montant_mineur AS signe_mineur "
            "FROM operation o "
            "JOIN mouvement_compte m ON m.id = ("
            "  SELECT MIN(id) FROM mouvement_compte WHERE operation_id = o.id) "
            "WHERE o.type_operation = 'INCONNU' AND o.statut = 'ACTIVE' "
            "AND (CAST(:apres AS BIGINT) IS NULL OR o.id < :apres) "
            "ORDER BY o.id DESC LIMIT :limite"
        ), {"apres": apres_id, "limite": limite}).mappings()]

    def doublons_candidats(self, tolerance_jours: int) -> list[tuple[int, int]]:
        """Paires (a, b) actives de même type, compte, devise et montant, à date proche.

        Critères : EF-TR-036 et règles métier §12.3 (voir INC-24). Sont exclues les
        paires déjà décidées et celles issues de deux prévisions distinctes.
        """
        ecart = ecart_jours_sql(self.s, "a.date_operation", "b.date_operation")
        paires = self.s.execute(text(
            "SELECT DISTINCT a.id, b.id "
            "FROM operation a "
            "JOIN operation b ON b.id > a.id "
            "JOIN mouvement_compte ma ON ma.operation_id = a.id "
            "JOIN mouvement_compte mb ON mb.operation_id = b.id AND mb.compte_id = ma.compte_id "
            "WHERE a.statut = 'ACTIVE' AND b.statut = 'ACTIVE' "
            "AND a.type_operation = b.type_operation "
            "AND a.devise_code = b.devise_code "
            "AND a.montant_mineur = b.montant_mineur "
            f"AND {ecart} <= :tolerance "
            "AND NOT EXISTS ("
            "  SELECT 1 FROM decision_doublon d "
            "  WHERE d.operation_a_id = a.id AND d.operation_b_id = b.id) "
            "AND NOT EXISTS ("
            "  SELECT 1 FROM depense da "
            "  JOIN depense db ON db.operation_id = b.id AND da.operation_id = a.id "
            "  WHERE da.prevision_id IS NOT NULL AND db.prevision_id IS NOT NULL "
            "  AND da.prevision_id <> db.prevision_id) "
            "ORDER BY a.id, b.id"
        ), {"tolerance": tolerance_jours}).all()
        return [(int(a), int(b)) for a, b in paires]

    def decision_lire(self, operation_a_id: int, operation_b_id: int) -> str | None:
        ligne = self.s.execute(text(
            "SELECT decision FROM decision_doublon "
            "WHERE operation_a_id = :a AND operation_b_id = :b"
        ), {"a": operation_a_id, "b": operation_b_id}).first()
        return None if ligne is None else str(ligne[0])
