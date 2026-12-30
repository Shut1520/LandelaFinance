"""Fiches des sauvegardes et des restaurations (SAV-01 à SAV-06)."""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.orm import Session


class SauvegardesRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def lister(self, apres_id: int | None, limite: int) -> list[dict]:
        requete = "SELECT * FROM sauvegarde WHERE 1=1"
        params: dict = {"limite": limite}
        if apres_id is not None:
            requete += " AND id<:apres"
            params["apres"] = apres_id
        requete += " ORDER BY id DESC LIMIT :limite"
        return [dict(r) for r in self.s.execute(text(requete), params).mappings()]

    def lire(self, sauvegarde_id: int) -> dict | None:
        r = self.s.execute(text(
            "SELECT * FROM sauvegarde WHERE id=:id"
        ), {"id": sauvegarde_id}).mappings().first()
        return None if r is None else dict(r)

    def derniere_automatique(self) -> str | None:
        r = self.s.execute(text(
            "SELECT cree_le FROM sauvegarde WHERE type_sauvegarde='AUTOMATIQUE' "
            "ORDER BY cree_le DESC, id DESC LIMIT 1"
        )).scalar_one_or_none()
        return None if r is None else str(r)

    def creer(self, fiche: dict) -> int:
        resultat = self.s.execute(text(
            "INSERT INTO sauvegarde "
            "(nom_fichier, cree_le, type_sauvegarde, empreinte, version_schema, taille_octets) "
            "VALUES (:nom_fichier, :cree_le, :type_sauvegarde, :empreinte, :version_schema, :taille_octets) RETURNING id"
        ), fiche)
        return int(resultat.scalar_one())

    def restaurer_creer(self, sauvegarde_id: int, securite_id: int, date_heure: str, resultat: str) -> int:
        r = self.s.execute(text(
            "INSERT INTO restauration (sauvegarde_id, sauvegarde_securite_id, date_heure, resultat) "
            "VALUES (:sauvegarde_id, :securite_id, :date_heure, :resultat) RETURNING id"
        ), {
            "sauvegarde_id": sauvegarde_id, "securite_id": securite_id,
            "date_heure": date_heure, "resultat": resultat,
        })
        return int(r.scalar_one())

    def restaurations_lister(self, apres_id: int | None, limite: int) -> list[dict]:
        requete = "SELECT * FROM restauration WHERE 1=1"
        params: dict = {"limite": limite}
        if apres_id is not None:
            requete += " AND id<:apres"
            params["apres"] = apres_id
        requete += " ORDER BY id DESC LIMIT :limite"
        return [dict(r) for r in self.s.execute(text(requete), params).mappings()]

    def restauration_lire(self, restauration_id: int) -> dict | None:
        r = self.s.execute(text(
            "SELECT * FROM restauration WHERE id=:id"
        ), {"id": restauration_id}).mappings().first()
        return None if r is None else dict(r)
