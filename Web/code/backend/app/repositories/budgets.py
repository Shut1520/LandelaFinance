"""Accès aux budgets, versions, limites et dépenses pertinentes."""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.orm import Session


class BudgetsRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def categorie_lire(self, categorie_id: int) -> dict | None:
        r = self.s.execute(text(
            "SELECT id, nom, sens, active, personnalisee "
            "FROM categorie WHERE id=:id"
        ), {"id": categorie_id}).mappings().first()
        return None if r is None else dict(r)

    def devise_tenue(self) -> bool:
        return True

    def lister(
        self, statut: str | None, apres_id: int | None, limite: int,
    ) -> list[dict]:
        requete = (
            "SELECT id, libelle, portee, devise_code, periode_debut, periode_fin, "
            "seuil_alerte_pct, statut "
            "FROM budget WHERE 1=1"
        )
        params: dict = {"limite": limite}
        if statut:
            requete += " AND statut=:statut"
            params["statut"] = statut
        if apres_id is not None:
            requete += " AND id<:apres"
            params["apres"] = apres_id
        requete += " ORDER BY id DESC LIMIT :limite"
        return [dict(r) for r in self.s.execute(text(requete), params).mappings()]

    def lire(self, budget_id: int) -> dict | None:
        r = self.s.execute(text(
            "SELECT id, libelle, portee, devise_code, periode_debut, periode_fin, "
            "seuil_alerte_pct, statut "
            "FROM budget WHERE id=:id"
        ), {"id": budget_id}).mappings().first()
        return None if r is None else dict(r)

    def creer(
        self, libelle: str, portee: str, devise: str,
        periode_debut: str, periode_fin: str, seuil: int | None,
    ) -> int:
        r = self.s.execute(text(
            "INSERT INTO budget "
            "(libelle, portee, devise_code, periode_debut, periode_fin, seuil_alerte_pct) "
            "VALUES (:libelle, :portee, :devise, :debut, :fin, :seuil) RETURNING id"
        ), {
            "libelle": libelle, "portee": portee, "devise": devise,
            "debut": periode_debut, "fin": periode_fin, "seuil": seuil,
        })
        return int(r.scalar_one())

    def cloturer(self, budget_id: int) -> None:
        self.s.execute(text(
            "UPDATE budget SET statut='CLOTURE' WHERE id=:id"
        ), {"id": budget_id})

    def version_courante(self, budget_id: int) -> dict | None:
        r = self.s.execute(text(
            "SELECT id, budget_id, numero, montant_global_mineur, valide_du, valide_au, motif "
            "FROM budget_version "
            "WHERE budget_id=:budget AND valide_au IS NULL "
            "ORDER BY numero DESC LIMIT 1"
        ), {"budget": budget_id}).mappings().first()
        return None if r is None else dict(r)

    def versions(self, budget_id: int) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT id, budget_id, numero, montant_global_mineur, valide_du, valide_au, motif "
            "FROM budget_version WHERE budget_id=:budget "
            "ORDER BY numero DESC"
        ), {"budget": budget_id}).mappings()]

    def limites(self, version_id: int) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT l.categorie_id, c.nom AS categorie, l.montant_limite_mineur "
            "FROM limite_categorie l JOIN categorie c ON c.id=l.categorie_id "
            "WHERE l.budget_version_id=:version "
            "ORDER BY c.nom"
        ), {"version": version_id}).mappings()]

    def creer_version(
        self, budget_id: int, numero: int, montant_global: int | None,
        valide_du: str, motif: str | None,
    ) -> int:
        r = self.s.execute(text(
            "INSERT INTO budget_version "
            "(budget_id, numero, montant_global_mineur, valide_du, motif) "
            "VALUES (:budget, :numero, :montant, :valide, :motif) RETURNING id"
        ), {
            "budget": budget_id, "numero": numero, "montant": montant_global,
            "valide": valide_du, "motif": motif,
        })
        return int(r.scalar_one())

    def cloturer_version(self, version_id: int, valide_au: str) -> None:
        self.s.execute(text(
            "UPDATE budget_version SET valide_au=:fin WHERE id=:id"
        ), {"fin": valide_au, "id": version_id})

    def ajouter_limite(self, version_id: int, categorie_id: int, montant: int) -> None:
        self.s.execute(text(
            "INSERT INTO limite_categorie "
            "(budget_version_id, categorie_id, montant_limite_mineur) "
            "VALUES (:version, :categorie, :montant)"
        ), {
            "version": version_id, "categorie": categorie_id, "montant": montant,
        })

    def depenses_periode(
        self, devise: str, debut: str, fin: str,
        categorie_id: int | None = None,
    ) -> int:
        condition = ""
        params: dict = {"devise": devise, "debut": debut, "fin": fin}
        if categorie_id is not None:
            condition = " AND d.categorie_id=:categorie"
            params["categorie"] = categorie_id
        r = self.s.execute(text(
            "SELECT COALESCE(CAST(SUM(vdn.net_mineur) AS BIGINT),0) "
            "FROM operation o JOIN depense d ON d.operation_id=o.id "
            "JOIN v_depense_nette vdn ON vdn.depense_id=d.operation_id "
            "WHERE o.type_operation='DEPENSE' AND o.statut='ACTIVE' "
            "AND o.devise_code=:devise "
            "AND substr(o.date_operation,1,10)>=:debut "
            "AND substr(o.date_operation,1,10)<=:fin" + condition
        ), params).scalar_one()
        return int(r)

    def chevauchant(self, debut: str, fin: str) -> list[dict]:
        """Budgets actifs dont la période chevauche [debut, fin] (analyses et rapports)."""
        return [dict(r) for r in self.s.execute(text(
            "SELECT id, libelle, portee, devise_code, periode_debut, periode_fin, "
            "seuil_alerte_pct, statut FROM budget "
            "WHERE statut='ACTIF' AND periode_debut<=:fin AND periode_fin>=:debut "
            "ORDER BY libelle, id"
        ), {"debut": debut, "fin": fin}).mappings()]

    def categories_budgedes(self, debut: str, fin: str) -> set[int]:
        """Catégories ayant une limite dans un budget applicable à la période (EF-AN-009)."""
        lignes = self.s.execute(text(
            "SELECT DISTINCT l.categorie_id AS categorie_id "
            "FROM limite_categorie l "
            "JOIN budget_version bv ON bv.id=l.budget_version_id "
            "JOIN budget b ON b.id=bv.budget_id "
            "WHERE b.statut='ACTIF' AND b.periode_debut<=:fin AND b.periode_fin>=:debut "
            "AND bv.valide_du<=:fin AND (bv.valide_au IS NULL OR bv.valide_au>=:debut)"
        ), {"debut": debut, "fin": fin}).mappings()
        return {int(r["categorie_id"]) for r in lignes}
