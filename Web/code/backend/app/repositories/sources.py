"""Accès aux sources de financement et à leurs montants encore disponibles."""
from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy import text
from sqlalchemy.orm import Session


@dataclass(frozen=True)
class LigneSource:
    id: int
    compte_id: int
    nature_source: str
    description: str | None
    total_mineur: int
    restant_mineur: int
    devise_code: str


class SourceFinancementRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def lister(self, compte_id: int, devise: str | None = None) -> list[LigneSource]:
        lignes = self.s.execute(text(
            "SELECT sf.id, sf.compte_id, sf.nature_source, sf.description, sf.montant_total_mineur, "
            "sf.devise_code, COALESCE(CAST(SUM(CASE WHEN o.statut = 'ACTIVE' "
            "THEN a.montant_compte_mineur ELSE 0 END) AS BIGINT), 0) AS affecte, "
            "COALESCE(v.solde_mineur, 0) AS solde "
            "FROM source_financement sf "
            "LEFT JOIN allocation a ON a.source_id = sf.id "
            "LEFT JOIN paiement p ON p.id = a.paiement_id "
            "LEFT JOIN operation o ON o.id = p.depense_id "
            "LEFT JOIN v_solde_compte v ON v.compte_id = sf.compte_id AND v.devise_code = sf.devise_code "
            "WHERE sf.compte_id = :compte AND sf.montant_total_mineur IS NOT NULL "
            "AND (CAST(:devise AS TEXT) IS NULL OR sf.devise_code = :devise) "
            "GROUP BY sf.id, v.solde_mineur ORDER BY sf.id"
        ), {"compte": compte_id, "devise": devise}).mappings()

        resultat = []
        solde_deja_attribue: dict[str, int] = {}
        for ligne in lignes:
            devise_code = ligne["devise_code"]
            restant_brut = max(0, int(ligne["montant_total_mineur"]) - int(ligne["affecte"]))
            solde = max(0, int(ligne["solde"]))
            restant = min(restant_brut, max(0, solde - solde_deja_attribue.get(devise_code, 0)))
            solde_deja_attribue[devise_code] = solde_deja_attribue.get(devise_code, 0) + restant
            resultat.append(LigneSource(
                id=int(ligne["id"]), compte_id=int(ligne["compte_id"]),
                nature_source=ligne["nature_source"], description=ligne["description"],
                total_mineur=int(ligne["montant_total_mineur"]), restant_mineur=restant,
                devise_code=devise_code,
            ))
        return resultat

    def lire(self, source_id: int) -> dict | None:
        ligne = self.s.execute(text(
            "SELECT sf.id, sf.compte_id, sf.nature_source, sf.description, sf.montant_total_mineur, "
            "sf.devise_code, COALESCE(CAST(SUM(CASE WHEN o.statut = 'ACTIVE' "
            "THEN a.montant_compte_mineur ELSE 0 END) AS BIGINT), 0) AS affecte "
            "FROM source_financement sf LEFT JOIN allocation a ON a.source_id = sf.id "
            "LEFT JOIN paiement p ON p.id = a.paiement_id "
            "LEFT JOIN operation o ON o.id = p.depense_id "
            "WHERE sf.id = :id GROUP BY sf.id"
        ), {"id": source_id}).mappings().first()
        if ligne is None:
            return None
        return {
            "id": int(ligne["id"]),
            "compte_id": int(ligne["compte_id"]),
            "nature_source": ligne["nature_source"],
            "description": ligne["description"],
            "total_mineur": ligne["montant_total_mineur"],
            "affecte_mineur": int(ligne["affecte"]),
            "devise_code": ligne["devise_code"],
        }

    def creer(self, compte_id: int, operation_id: int | None, nature: str, montant_mineur: int,
              devise: str, description: str | None) -> int:
        result = self.s.execute(text(
            "INSERT INTO source_financement "
            "(compte_id, operation_origine_id, nature_source, montant_total_mineur, devise_code, description) "
            "VALUES (:compte, :operation, :nature, :montant, :devise, :description) RETURNING id"
        ), {"compte": compte_id, "operation": operation_id, "nature": nature, "montant": montant_mineur,
            "devise": devise, "description": description})
        return int(result.scalar_one())
