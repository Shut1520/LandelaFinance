"""Agrégats de l'analyse des dépenses (ANA-01)."""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.orm import Session

MONTANT = "CASE WHEN :net THEN vdn.net_mineur ELSE vdn.brut_mineur END"


class AnalysesRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def par_categorie(self, debut: str, fin: str, net: bool) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT d.categorie_id AS cle, c.nom AS libelle, o.devise_code, "
            f"CAST(SUM({MONTANT}) AS BIGINT) AS montant_mineur "
            "FROM operation o JOIN depense d ON d.operation_id=o.id "
            "JOIN categorie c ON c.id=d.categorie_id "
            "JOIN v_depense_nette vdn ON vdn.depense_id=d.operation_id "
            "WHERE o.type_operation='DEPENSE' AND o.statut='ACTIVE' "
            "AND substr(o.date_operation,1,10)>=:debut AND substr(o.date_operation,1,10)<=:fin "
            "GROUP BY d.categorie_id, c.nom, o.devise_code"
        ), {"debut": debut, "fin": fin, "net": net}).mappings()]

    def par_nature(self, debut: str, fin: str, net: bool) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT d.nature AS cle, d.nature AS libelle, o.devise_code, "
            f"CAST(SUM({MONTANT}) AS BIGINT) AS montant_mineur "
            "FROM operation o JOIN depense d ON d.operation_id=o.id "
            "JOIN v_depense_nette vdn ON vdn.depense_id=d.operation_id "
            "WHERE o.type_operation='DEPENSE' AND o.statut='ACTIVE' "
            "AND substr(o.date_operation,1,10)>=:debut AND substr(o.date_operation,1,10)<=:fin "
            "GROUP BY d.nature, o.devise_code"
        ), {"debut": debut, "fin": fin, "net": net}).mappings()]

    def par_mois(self, debut: str, fin: str, net: bool) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT substr(o.date_operation,1,7) AS cle, NULL AS libelle, o.devise_code, "
            f"CAST(SUM({MONTANT}) AS BIGINT) AS montant_mineur "
            "FROM operation o JOIN depense d ON d.operation_id=o.id "
            "JOIN v_depense_nette vdn ON vdn.depense_id=d.operation_id "
            "WHERE o.type_operation='DEPENSE' AND o.statut='ACTIVE' "
            "AND substr(o.date_operation,1,10)>=:debut AND substr(o.date_operation,1,10)<=:fin "
            "GROUP BY cle, o.devise_code"
        ), {"debut": debut, "fin": fin, "net": net}).mappings()]

    def par_compte(self, debut: str, fin: str, net: bool) -> list[dict]:
        """Dépenses par compte payeur.

        Une dépense peut être répartie entre plusieurs sources (donc plusieurs comptes).
        Le net d'une dépense remboursée est réparti au prorata de ses allocations, avec
        la méthode du plus fort reste pour ne perdre aucune unité mineure.
        """
        lignes = [dict(r) for r in self.s.execute(text(
            "SELECT p.depense_id, sf.compte_id AS cle, c.nom AS libelle, "
            "o.devise_code, a.montant_depense_mineur AS montant_mineur, "
            "vdn.brut_mineur, vdn.net_mineur "
            "FROM allocation a "
            "JOIN paiement p ON p.id=a.paiement_id "
            "JOIN depense d ON d.operation_id=p.depense_id "
            "JOIN operation o ON o.id=d.operation_id "
            "JOIN source_financement sf ON sf.id=a.source_id "
            "JOIN compte c ON c.id=sf.compte_id "
            "JOIN v_depense_nette vdn ON vdn.depense_id=d.operation_id "
            "WHERE o.type_operation='DEPENSE' AND o.statut='ACTIVE' "
            "AND substr(o.date_operation,1,10)>=:debut AND substr(o.date_operation,1,10)<=:fin "
            "ORDER BY p.depense_id, a.id"
        ), {"debut": debut, "fin": fin}).mappings()]
        par_depense: dict[int, list[dict]] = {}
        for ligne in lignes:
            par_depense.setdefault(int(ligne["depense_id"]), []).append(ligne)
        agregat: dict[tuple, int] = {}
        for allocations in par_depense.values():
            parts_exactes = [int(a["montant_mineur"]) for a in allocations]
            if net:
                net_mineur = int(allocations[0]["net_mineur"])
                parts = self._repartir(net_mineur, parts_exactes)
            else:
                parts = parts_exactes
            for allocation, part in zip(allocations, parts):
                cle = (int(allocation["cle"]), allocation["libelle"], allocation["devise_code"])
                agregat[cle] = agregat.get(cle, 0) + part
        return [
            {"cle": cle[0], "libelle": cle[1], "devise_code": cle[2], "montant_mineur": montant}
            for cle, montant in agregat.items()
        ]

    def depenses_detaillees(self, debut: str, fin: str) -> list[dict]:
        """Dépenses actives nettes de la période, une ligne par opération (ANA-02, ANA-03)."""
        return [dict(r) for r in self.s.execute(text(
            "SELECT o.id AS operation_id, substr(o.date_operation,1,10) AS date, "
            "o.description, o.devise_code, d.categorie_id, c.nom AS categorie, "
            "d.nature, d.prevision_id, vdn.net_mineur "
            "FROM operation o JOIN depense d ON d.operation_id=o.id "
            "JOIN categorie c ON c.id=d.categorie_id "
            "JOIN v_depense_nette vdn ON vdn.depense_id=d.operation_id "
            "WHERE o.type_operation='DEPENSE' AND o.statut='ACTIVE' "
            "AND substr(o.date_operation,1,10)>=:debut AND substr(o.date_operation,1,10)<=:fin "
            "ORDER BY o.date_operation, o.id"
        ), {"debut": debut, "fin": fin}).mappings()]

    def previsions_periode(self, debut: str, fin: str) -> list[dict]:
        """Prévisions non réalisées ni annulées de la période, avec leur restant à payer.

        Le restant est dans la devise de la prévision (montant_mineur moins les
        règlements imputés, prevision_reglement). La date retenue est la date
        effective de L3-PV : report, sinon date ajustée, sinon échéance.
        """
        date_effective = "COALESCE(p.date_report, p.date_ajustee, p.date_theorique, p.date_echeance)"
        return [dict(r) for r in self.s.execute(text(
            f"SELECT p.id, p.libelle, p.categorie_id, c.nom AS categorie, p.devise_code, "
            f"p.montant_mineur, {date_effective} AS date_effective, "
            "COALESCE((SELECT CAST(SUM(pr.montant_applique_mineur) AS BIGINT) FROM prevision_reglement pr "
            "WHERE pr.prevision_id=p.id), 0) AS montant_paye_mineur "
            "FROM prevision p JOIN categorie c ON c.id=p.categorie_id "
            "WHERE p.etat IN ('PREVUE','REPORTEE','EN_RETARD') "
            f"AND substr({date_effective},1,10)>=:debut AND substr({date_effective},1,10)<=:fin "
            "ORDER BY date_effective, p.id"
        ), {"debut": debut, "fin": fin}).mappings()]

    @staticmethod
    def _repartir(total: int, montants: list[int]) -> list[int]:
        """Répartit `total` au prorata de `montants`, au plus fort reste."""
        if total < 0:
            return [-part for part in AnalysesRepository._repartir(-total, montants)]
        base = sum(montants)
        if base <= 0:
            return [0 for _ in montants]
        parts = [montant * total // base for montant in montants]
        reste = total - sum(parts)
        if reste > 0:
            ordre = sorted(
                range(len(montants)),
                key=lambda i: (montants[i] * total) % base,
                reverse=True,
            )
            for i in ordre[:reste]:
                parts[i] += 1
        return parts
