"""Accès aux prévisions, récurrences, frais prévus et règlements de prévision."""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.orm import Session

DATE_EFFECTIVE = "COALESCE(p.date_report, p.date_ajustee, p.date_echeance)"


class PrevisionsRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def lire(self, prevision_id: int) -> dict | None:
        r = self.s.execute(text(
            "SELECT p.id, p.libelle, p.montant_mineur, p.montant_estime, p.devise_code, "
            "p.categorie_id, p.compte_suggere_id, p.date_echeance, p.date_theorique, "
            "p.date_ajustee, p.etat, p.date_report, p.recurrence_id, p.cree_le "
            "FROM prevision p WHERE p.id = :id"
        ), {"id": prevision_id}).mappings().first()
        return None if r is None else dict(r)

    def recurrence_lire(self, recurrence_id: int) -> dict | None:
        r = self.s.execute(text(
            "SELECT id, frequence, jour_du_mois, regle_jour_absent, regle_jour_non_ouvre, "
            "date_debut, date_fin, etat FROM recurrence WHERE id = :id"
        ), {"id": recurrence_id}).mappings().first()
        return None if r is None else dict(r)

    def lister(
        self, *, etat: str | None, du: str | None, au: str | None,
        apres: list | None, limite: int,
    ) -> list[dict]:
        requete = (
            "SELECT p.id, p.libelle, p.montant_mineur, p.montant_estime, p.devise_code, "
            "p.categorie_id, p.compte_suggere_id, p.date_echeance, p.date_theorique, "
            "p.date_ajustee, p.etat, p.date_report, p.recurrence_id, p.cree_le "
            f"FROM prevision p WHERE 1=1"
        )
        params: dict = {"limite": limite}
        if etat:
            requete += " AND p.etat = :etat"
            params["etat"] = etat
        if du:
            requete += f" AND {DATE_EFFECTIVE} >= :du"
            params["du"] = du
        if au:
            requete += f" AND {DATE_EFFECTIVE} <= :au"
            params["au"] = au
        if apres is not None:
            requete += (
                f" AND ({DATE_EFFECTIVE} > :apres_date "
                f"OR ({DATE_EFFECTIVE} = :apres_date AND p.id > :apres_id))"
            )
            params["apres_date"] = apres[0]
            params["apres_id"] = apres[1]
        requete += f" ORDER BY {DATE_EFFECTIVE} ASC, p.id ASC LIMIT :limite"
        return [dict(r) for r in self.s.execute(text(requete), params).mappings()]

    def date_effective(self, ligne: dict) -> str:
        return ligne["date_report"] or ligne["date_ajustee"] or ligne["date_echeance"]

    def montant_paye(self, prevision_id: int) -> int:
        r = self.s.execute(text(
            "SELECT COALESCE(CAST(SUM(montant_applique_mineur) AS BIGINT), 0) FROM prevision_reglement "
            "WHERE prevision_id = :id"
        ), {"id": prevision_id}).scalar_one()
        return int(r)

    def frais_prevus(self, prevision_id: int) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT id, libelle, montant_prevu_mineur, montant_reel_mineur, devise_code, depense_id "
            "FROM frais_prevu WHERE prevision_id = :id ORDER BY id"
        ), {"id": prevision_id}).mappings()]

    def creer_prevision(self, valeurs: dict) -> int:
        r = self.s.execute(text(
            "INSERT INTO prevision "
            "(libelle, montant_mineur, montant_estime, devise_code, categorie_id, "
            "compte_suggere_id, date_echeance, date_theorique, date_ajustee, etat, recurrence_id) "
            "VALUES (:libelle, :montant, :estimation, :devise, :categorie, :compte_suggere, "
            ":echeance, :theorique, :ajustee, 'PREVUE', :recurrence) RETURNING id"
        ), valeurs)
        return int(r.scalar_one())

    def creer_recurrence(self, valeurs: dict) -> int:
        r = self.s.execute(text(
            "INSERT INTO recurrence "
            "(frequence, jour_du_mois, regle_jour_absent, regle_jour_non_ouvre, date_debut, date_fin, etat) "
            "VALUES (:frequence, :jour, :absent, :non_ouvre, :debut, :fin, 'ACTIVE') RETURNING id"
        ), valeurs)
        return int(r.scalar_one())

    def ajouter_frais(self, prevision_id: int, libelle: str, montant_prevu: int,
                      devise: str, montant_reel: int | None = None,
                      depense_id: int | None = None) -> int:
        r = self.s.execute(text(
            "INSERT INTO frais_prevu "
            "(prevision_id, libelle, montant_prevu_mineur, montant_reel_mineur, devise_code, depense_id) "
            "VALUES (:prevision, :libelle, :prevu, :reel, :devise, :depense) RETURNING id"
        ), {"prevision": prevision_id, "libelle": libelle, "prevu": montant_prevu,
            "reel": montant_reel, "devise": devise, "depense": depense_id})
        return int(r.scalar_one())

    def lignes_recurrence(self, recurrence_id: int) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT p.id, p.libelle, p.montant_mineur, p.montant_estime, p.devise_code, "
            "p.categorie_id, p.compte_suggere_id, p.date_echeance, p.date_theorique, "
            "p.date_ajustee, p.etat, p.date_report, p.recurrence_id, p.cree_le "
            "FROM prevision p WHERE p.recurrence_id = :rec ORDER BY p.date_theorique, p.id"
        ), {"rec": recurrence_id}).mappings()]

    def occurrence_existante(self, recurrence_id: int, date_theorique: str) -> bool:
        return self.s.execute(text(
            "SELECT 1 FROM prevision WHERE recurrence_id = :rec AND date_theorique = :date"
        ), {"rec": recurrence_id, "date": date_theorique}).first() is not None

    def recurrences_actives(self) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT id, frequence, jour_du_mois, regle_jour_absent, regle_jour_non_ouvre, "
            "date_debut, date_fin, etat FROM recurrence WHERE etat = 'ACTIVE' ORDER BY id"
        )).mappings()]

    def previsions_fenetre(self, du: str, au: str) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT p.id, p.libelle, p.montant_mineur, p.montant_estime, p.devise_code, "
            "p.categorie_id, p.compte_suggere_id, p.date_echeance, p.date_theorique, "
            "p.date_ajustee, p.etat, p.date_report, p.recurrence_id, p.cree_le "
            "FROM prevision p "
            "WHERE COALESCE(p.date_theorique, p.date_echeance) >= :du "
            "AND COALESCE(p.date_theorique, p.date_echeance) <= :au "
            "ORDER BY COALESCE(p.date_theorique, p.date_echeance), p.id"
        ), {"du": du, "au": au}).mappings()]

    def en_retard_candidats(self, aujourd_hui: str) -> list[int]:
        return [int(r[0]) for r in self.s.execute(text(
            "SELECT id FROM prevision WHERE etat IN ('PREVUE', 'REPORTEE') "
            f"AND {DATE_EFFECTIVE.replace('p.', '')} < :date ORDER BY id"
        ), {"date": aujourd_hui}).all()]
