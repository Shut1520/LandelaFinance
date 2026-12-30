"""Accès aux alertes et à leur historique d’évolution."""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.orm import Session


class AlertesRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def lister(
        self, statut: str | None, niveau: str | None,
        apres_id: int | None, limite: int,
    ) -> list[dict]:
        requete = (
            "SELECT id, type_alerte, budget_id, niveau, message, creee_le, statut, resolue_le "
            "FROM alerte WHERE 1=1"
        )
        params: dict = {"limite": limite}
        if statut:
            requete += " AND statut=:statut"
            params["statut"] = statut
        if niveau:
            requete += " AND niveau=:niveau"
            params["niveau"] = niveau
        if apres_id is not None:
            requete += " AND id<:apres"
            params["apres"] = apres_id
        requete += " ORDER BY id DESC LIMIT :limite"
        return [dict(r) for r in self.s.execute(text(requete), params).mappings()]

    def lire(self, alerte_id: int) -> dict | None:
        r = self.s.execute(text(
            "SELECT id, type_alerte, budget_id, niveau, message, creee_le, statut, resolue_le "
            "FROM alerte WHERE id=:id"
        ), {"id": alerte_id}).mappings().first()
        return None if r is None else dict(r)

    def evolution(self, alerte_id: int) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT id, date_heure, ancien_niveau, nouveau_niveau, commentaire "
            "FROM alerte_evolution WHERE alerte_id=:id ORDER BY id DESC"
        ), {"id": alerte_id}).mappings()]

    def active_budget_type(self, budget_id: int, type_alerte: str) -> dict | None:
        r = self.s.execute(text(
            "SELECT id, type_alerte, budget_id, niveau, message, creee_le, statut, resolue_le "
            "FROM alerte WHERE budget_id=:budget AND type_alerte=:type "
            "AND statut='ACTIVE' ORDER BY id DESC LIMIT 1"
        ), {"budget": budget_id, "type": type_alerte}).mappings().first()
        return None if r is None else dict(r)

    def creer(
        self, type_alerte: str, budget_id: int | None,
        niveau: str, message: str,
    ) -> int:
        r = self.s.execute(text(
            "INSERT INTO alerte (type_alerte, budget_id, niveau, message) "
            "VALUES (:type, :budget, :niveau, :message) RETURNING id"
        ), {
            "type": type_alerte, "budget": budget_id,
            "niveau": niveau, "message": message,
        })
        alerte_id = int(r.scalar_one())
        self.s.execute(text(
            "INSERT INTO alerte_evolution "
            "(alerte_id, ancien_niveau, nouveau_niveau, commentaire) "
            "VALUES (:alerte, NULL, :niveau, 'Création')"
        ), {"alerte": alerte_id, "niveau": niveau})
        return alerte_id

    def changer_niveau(self, alerte_id: int, ancien: str, nouveau: str, commentaire: str) -> None:
        self.s.execute(text(
            "UPDATE alerte SET niveau=:niveau WHERE id=:id"
        ), {"niveau": nouveau, "id": alerte_id})
        self.s.execute(text(
            "INSERT INTO alerte_evolution "
            "(alerte_id, ancien_niveau, nouveau_niveau, commentaire) "
            "VALUES (:alerte, :ancien, :nouveau, :commentaire)"
        ), {
            "alerte": alerte_id, "ancien": ancien,
            "nouveau": nouveau, "commentaire": commentaire,
        })

    def resoudre(self, alerte_id: int, resolue_le: str) -> None:
        ancien = self.lire(alerte_id)
        if ancien is None or ancien["statut"] == "RESOLUE":
            return
        self.s.execute(text(
            "UPDATE alerte SET statut='RESOLUE', resolue_le=:date WHERE id=:id"
        ), {"date": resolue_le, "id": alerte_id})
        self.s.execute(text(
            "INSERT INTO alerte_evolution "
            "(alerte_id, ancien_niveau, nouveau_niveau, commentaire) "
            "VALUES (:alerte, :niveau, :niveau, 'Résolution')"
        ), {"alerte": alerte_id, "niveau": ancien["niveau"]})

    def budgets_actifs(self) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT b.id, b.libelle, b.portee, b.devise_code, b.periode_debut, b.periode_fin, "
            "b.seuil_alerte_pct, bv.id AS version_id, bv.montant_global_mineur "
            "FROM budget b JOIN budget_version bv ON bv.budget_id=b.id "
            "WHERE b.statut='ACTIF' AND bv.valide_au IS NULL"
        )).mappings()]

    def limites_version(self, version_id: int) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT categorie_id, montant_limite_mineur "
            "FROM limite_categorie WHERE budget_version_id=:version"
        ), {"version": version_id}).mappings()]

    def depenses(
        self, devise: str, debut: str, fin: str,
        categorie_id: int | None = None,
    ) -> int:
        condition = ""
        params: dict = {"devise": devise, "debut": debut, "fin": fin}
        if categorie_id is not None:
            condition = " AND d.categorie_id=:categorie"
            params["categorie"] = categorie_id
        r = self.s.execute(text(
            "SELECT COALESCE(CAST(SUM(o.montant_mineur) AS BIGINT),0) "
            "FROM operation o JOIN depense d ON d.operation_id=o.id "
            "WHERE o.type_operation='DEPENSE' AND o.statut='ACTIVE' "
            "AND o.devise_code=:devise "
            "AND substr(o.date_operation,1,10)>=:debut "
            "AND substr(o.date_operation,1,10)<=:fin" + condition
        ), params).scalar_one()
        return int(r)
