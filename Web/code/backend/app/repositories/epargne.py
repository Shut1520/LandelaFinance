"""Requêtes de suivi des objectifs et des soldes d’épargne."""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.orm import Session


class EpargneRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def compte(self, compte_id: int) -> dict | None:
        ligne = self.s.execute(text(
            "SELECT id, nom, actif, est_epargne FROM compte WHERE id=:id"
        ), {"id": compte_id}).mappings().first()
        return None if ligne is None else dict(ligne)

    def compte_tient(self, compte_id: int, devise: str) -> bool:
        return self.s.execute(text(
            "SELECT 1 FROM compte_devise WHERE compte_id=:compte AND devise_code=:devise"
        ), {"compte": compte_id, "devise": devise}).first() is not None

    def solde(self, compte_id: int, devise: str) -> int:
        ligne = self.s.execute(text(
            "SELECT solde_mineur FROM v_solde_compte "
            "WHERE compte_id=:compte AND devise_code=:devise"
        ), {"compte": compte_id, "devise": devise}).first()
        return 0 if ligne is None else int(ligne[0])

    def epargne_nette(self, objectif_id: int) -> int:
        ligne = self.s.execute(text(
            "SELECT COALESCE(CAST(SUM(m.montant_mineur) AS BIGINT),0) "
            "FROM operation_epargne oe "
            "JOIN objectif_epargne g ON g.id=oe.objectif_id "
            "JOIN operation o ON o.id=oe.operation_id AND o.statut='ACTIVE' "
            "JOIN mouvement_compte m ON m.operation_id=o.id "
            "AND m.compte_id=g.compte_epargne_id AND m.devise_code=g.devise_code "
            "WHERE oe.objectif_id=:id"
        ), {"id": objectif_id}).scalar_one()
        return int(ligne)

    def lire(self, objectif_id: int) -> dict | None:
        ligne = self.s.execute(text(
            "SELECT id, nom, montant_cible_mineur, devise_code, date_limite, description, "
            "compte_epargne_id, statut, cree_le FROM objectif_epargne WHERE id=:id"
        ), {"id": objectif_id}).mappings().first()
        return None if ligne is None else dict(ligne)

    def lister(self, statut: str | None, apres_id: int | None, limite: int) -> list[dict]:
        requete = (
            "SELECT id, nom, montant_cible_mineur, devise_code, date_limite, description, "
            "compte_epargne_id, statut, cree_le FROM objectif_epargne WHERE 1=1"
        )
        parametres = {"limite": limite}
        if statut is not None:
            requete += " AND statut=:statut"
            parametres["statut"] = statut
        if apres_id is not None:
            requete += " AND id<:apres_id"
            parametres["apres_id"] = apres_id
        requete += " ORDER BY id DESC LIMIT :limite"
        return [dict(ligne) for ligne in self.s.execute(text(requete), parametres).mappings()]

    def creer(self, nom: str, cible: int, devise: str, date_limite: str | None,
              description: str | None, compte_id: int) -> int:
        resultat = self.s.execute(text(
            "INSERT INTO objectif_epargne "
            "(nom, montant_cible_mineur, devise_code, date_limite, description, compte_epargne_id) "
            "VALUES (:nom, :cible, :devise, :date_limite, :description, :compte) RETURNING id"
        ), {
            "nom": nom, "cible": cible, "devise": devise, "date_limite": date_limite,
            "description": description, "compte": compte_id,
        })
        return int(resultat.scalar_one())

    def objectif_en_cours(self, compte_id: int) -> dict | None:
        ligne = self.s.execute(text(
            "SELECT id, nom, montant_cible_mineur, devise_code, date_limite, description, "
            "compte_epargne_id, statut, cree_le FROM objectif_epargne "
            "WHERE compte_epargne_id=:compte AND statut='EN_COURS' ORDER BY id DESC LIMIT 1"
        ), {"compte": compte_id}).mappings().first()
        return None if ligne is None else dict(ligne)

    def objectif_associe(self, compte_id: int) -> dict | None:
        ligne = self.s.execute(text(
            "SELECT id, nom, montant_cible_mineur, devise_code, date_limite, description, "
            "compte_epargne_id, statut, cree_le FROM objectif_epargne "
            "WHERE compte_epargne_id=:compte ORDER BY id DESC LIMIT 1"
        ), {"compte": compte_id}).mappings().first()
        return None if ligne is None else dict(ligne)

    def modifier(self, objectif_id: int, champs: dict) -> None:
        colonnes = {
            "nom": "nom",
            "montant_cible_mineur": "montant_cible_mineur",
            "date_limite": "date_limite",
            "description": "description",
        }
        affectations = ", ".join(f"{colonnes[cle]}=:{cle}" for cle in champs)
        self.s.execute(
            text(f"UPDATE objectif_epargne SET {affectations} WHERE id=:id"),
            {**champs, "id": objectif_id},
        )

    def changer_statut(self, objectif_id: int, statut: str) -> None:
        self.s.execute(text(
            "UPDATE objectif_epargne SET statut=:statut WHERE id=:id"
        ), {"statut": statut, "id": objectif_id})

    def epargne(self, debut: str | None = None, fin: str | None = None) -> list[tuple[str, int]]:
        filtre_date = ""
        parametres = {}
        if debut is not None and fin is not None:
            filtre_date = " AND substr(o.date_operation,1,10)>=:debut AND substr(o.date_operation,1,10)<=:fin"
            parametres = {"debut": debut, "fin": fin}
        return [(ligne["devise_code"], int(ligne["total"])) for ligne in self.s.execute(text(
            "SELECT m.devise_code, CAST(SUM(m.montant_mineur) AS BIGINT) AS total "
            "FROM operation_epargne oe "
            "JOIN objectif_epargne g ON g.id=oe.objectif_id "
            "JOIN operation o ON o.id=oe.operation_id AND o.statut='ACTIVE' "
            "JOIN mouvement_compte m ON m.operation_id=o.id AND m.compte_id=g.compte_epargne_id "
            "WHERE 1=1" + filtre_date + " GROUP BY m.devise_code"
        ), parametres).mappings()]

    def historique(self, objectif_id: int) -> list[dict]:
        return [dict(ligne) for ligne in self.s.execute(text(
            "SELECT oe.operation_id, oe.sens, o.date_operation, o.statut, "
            "t.compte_source_id, t.compte_destination_id, ABS(m.montant_mineur) AS montant_mineur, "
            "m.devise_code "
            "FROM operation_epargne oe "
            "JOIN objectif_epargne g ON g.id=oe.objectif_id "
            "JOIN operation o ON o.id=oe.operation_id "
            "JOIN transfert t ON t.operation_id=o.id "
            "JOIN mouvement_compte m ON m.operation_id=o.id AND m.compte_id=g.compte_epargne_id "
            "WHERE oe.objectif_id=:id ORDER BY o.date_operation DESC, o.id DESC"
        ), {"id": objectif_id}).mappings()]

    def operation_objectif(self, operation_id: int) -> dict | None:
        ligne = self.s.execute(text(
            "SELECT g.id, g.compte_epargne_id FROM operation_epargne oe "
            "JOIN objectif_epargne g ON g.id=oe.objectif_id WHERE oe.operation_id=:operation"
        ), {"operation": operation_id}).mappings().first()
        return None if ligne is None else dict(ligne)

    def soldes_par_type(self, est_epargne: bool) -> list[tuple[str, int]]:
        return [(ligne["devise_code"], int(ligne["total"])) for ligne in self.s.execute(text(
            "SELECT cd.devise_code, CAST(SUM(COALESCE(v.solde_mineur,0)) AS BIGINT) AS total "
            "FROM compte c JOIN compte_devise cd ON cd.compte_id=c.id "
            "LEFT JOIN v_solde_compte v ON v.compte_id=cd.compte_id AND v.devise_code=cd.devise_code "
            "WHERE c.est_epargne=:est_epargne AND (:est_epargne=1 OR c.actif=1) "
            "GROUP BY cd.devise_code ORDER BY cd.devise_code"
        ), {"est_epargne": int(est_epargne)}).mappings()]

    def synthese(self) -> dict:
        soldes = self.s.execute(text(
            "SELECT cd.compte_id, cd.devise_code, COALESCE(v.solde_mineur,0) AS solde "
            "FROM compte c JOIN compte_devise cd ON cd.compte_id=c.id "
            "LEFT JOIN v_solde_compte v ON v.compte_id=cd.compte_id AND v.devise_code=cd.devise_code "
            "WHERE c.est_epargne=1 ORDER BY cd.compte_id, cd.devise_code"
        )).mappings().all()
        par_devise: dict[str, int] = {}
        soldes_compte: dict[tuple[int, str], int] = {}
        for ligne in soldes:
            code = ligne["devise_code"]
            montant = int(ligne["solde"])
            par_devise[code] = par_devise.get(code, 0) + montant
            soldes_compte[(int(ligne["compte_id"]), code)] = montant

        objectifs = self.s.execute(text(
            "SELECT g.id, g.nom, g.compte_epargne_id, g.devise_code, g.statut "
            "FROM objectif_epargne g WHERE g.statut IN ('EN_COURS','ATTEINT') "
            "AND g.id=(SELECT MAX(g2.id) FROM objectif_epargne g2 "
            "WHERE g2.compte_epargne_id=g.compte_epargne_id) ORDER BY g.id"
        )).mappings().all()
        par_objectif = []
        reserves: dict[str, int] = {}
        for objectif in objectifs:
            code = objectif["devise_code"]
            montant = soldes_compte.get((int(objectif["compte_epargne_id"]), code), 0)
            reserves[code] = reserves.get(code, 0) + montant
            par_objectif.append({
                "objectif_id": int(objectif["id"]),
                "nom": objectif["nom"],
                "montant_mineur": montant,
                "devise_code": code,
                "statut": objectif["statut"],
            })
        libre = {code: montant - reserves.get(code, 0) for code, montant in par_devise.items()}
        return {
            "par_devise": par_devise,
            "par_objectif": par_objectif,
            "epargne_libre": libre,
        }

    def recalculer_statut_compte(self, compte_id: int) -> None:
        objectif = self.objectif_associe(compte_id)
        if objectif is None or objectif["statut"] == "ABANDONNE":
            return
        solde = self.solde(compte_id, objectif["devise_code"])
        statut = "ATTEINT" if solde >= int(objectif["montant_cible_mineur"]) else "EN_COURS"
        if statut != objectif["statut"]:
            self.changer_statut(int(objectif["id"]), statut)
