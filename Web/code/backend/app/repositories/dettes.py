"""Accès aux tiers et engagements financiers."""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.orm import Session


class DettesRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def tiers_liste(self, texte: str | None, apres_id: int | None, limite: int) -> list[dict]:
        requete = "SELECT id, nom, type_tiers, contact, note, actif FROM tiers WHERE 1=1"
        params: dict = {"limite": limite}
        if texte:
            requete += " AND lower(nom) LIKE :texte"
            params["texte"] = f"%{texte.lower()}%"
        if apres_id is not None:
            requete += " AND id<:apres"
            params["apres"] = apres_id
        requete += " ORDER BY id DESC LIMIT :limite"
        return [dict(r) for r in self.s.execute(text(requete), params).mappings()]

    def tiers_lire(self, tiers_id: int) -> dict | None:
        r = self.s.execute(text(
            "SELECT id, nom, type_tiers, contact, note, actif FROM tiers WHERE id=:id"
        ), {"id": tiers_id}).mappings().first()
        return None if r is None else dict(r)

    def tiers_nom_pris(self, nom: str, tiers_id: int | None = None) -> bool:
        requete = "SELECT 1 FROM tiers WHERE lower(nom)=lower(:nom)"
        params = {"nom": nom}
        if tiers_id is not None:
            requete += " AND id<>:tiers"
            params["tiers"] = tiers_id
        return self.s.execute(text(requete), params).first() is not None

    def tiers_creer(self, nom: str, type_tiers: str, contact: str | None, note: str | None) -> int:
        r = self.s.execute(text(
            "INSERT INTO tiers (nom, type_tiers, contact, note) "
            "VALUES (:nom, :type, :contact, :note) RETURNING id"
        ), {"nom": nom, "type": type_tiers, "contact": contact, "note": note})
        return int(r.scalar_one())

    def tiers_modifier(self, tiers_id: int, champs: dict) -> None:
        if not champs:
            return
        affectations = ", ".join(f"{cle}=:{cle}" for cle in champs)
        self.s.execute(
            text(f"UPDATE tiers SET {affectations} WHERE id=:id"),
            {**champs, "id": tiers_id},
        )

    def engagement_liste(
        self, sens: str, statut: str | None, tiers_id: int | None,
        apres_id: int | None, limite: int,
    ) -> list[dict]:
        requete = (
            "SELECT e.id, e.sens, e.tiers_id, e.montant_initial_mineur, e.devise_code, "
            "e.date_engagement, e.echeance, e.statut, e.operation_initiale_id "
            "FROM engagement e WHERE e.sens=:sens"
        )
        params: dict = {"sens": sens, "limite": limite}
        if statut:
            requete += " AND e.statut=:statut"
            params["statut"] = statut
        if tiers_id:
            requete += " AND e.tiers_id=:tiers"
            params["tiers"] = tiers_id
        if apres_id is not None:
            requete += " AND e.id<:apres"
            params["apres"] = apres_id
        requete += " ORDER BY e.id DESC LIMIT :limite"
        return [dict(r) for r in self.s.execute(text(requete), params).mappings()]

    def engagement_lire(self, engagement_id: int) -> dict | None:
        r = self.s.execute(text(
            "SELECT e.id, e.sens, e.tiers_id, e.montant_initial_mineur, e.devise_code, "
            "e.date_engagement, e.echeance, e.statut, e.operation_initiale_id "
            "FROM engagement e WHERE e.id=:id"
        ), {"id": engagement_id}).mappings().first()
        return None if r is None else dict(r)

    def engagement_restant(self, engagement_id: int) -> int:
        r = self.s.execute(text(
            "SELECT restant_mineur FROM v_restant_engagement WHERE engagement_id=:id"
        ), {"id": engagement_id}).first()
        return 0 if r is None else int(r[0])

    def engagement_creer(
        self, sens: str, tiers_id: int, montant: int, devise: str,
        date_engagement: str, echeance: str | None,
        operation_initiale_id: int, description: str | None,
    ) -> int:
        r = self.s.execute(text(
            "INSERT INTO engagement "
            "(sens, tiers_id, montant_initial_mineur, devise_code, date_engagement, echeance, "
            "operation_initiale_id) "
            "VALUES (:sens, :tiers, :montant, :devise, :date, :echeance, :operation) RETURNING id"
        ), {
            "sens": sens, "tiers": tiers_id, "montant": montant, "devise": devise,
            "date": date_engagement, "echeance": echeance,
            "operation": operation_initiale_id,
        })
        return int(r.scalar_one())

    def engagement_solder_si_necessaire(self, engagement_id: int) -> None:
        restant = self.engagement_restant(engagement_id)
        statut = "SOLDE" if restant == 0 else "EN_COURS"
        self.s.execute(text(
            "UPDATE engagement SET statut=:statut WHERE id=:id"
        ), {"statut": statut, "id": engagement_id})

    def remboursement_ajouter(
        self, operation_id: int, engagement_id: int,
        montant_applique: int, conversion_id: int | None,
    ) -> None:
        self.s.execute(text(
            "INSERT INTO remboursement_engagement "
            "(operation_id, engagement_id, montant_applique_mineur, conversion_id) "
            "VALUES (:operation, :engagement, :montant, :conversion)"
        ), {
            "operation": operation_id, "engagement": engagement_id,
            "montant": montant_applique, "conversion": conversion_id,
        })
