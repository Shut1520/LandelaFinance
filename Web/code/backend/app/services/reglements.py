"""Règlements de prévision (EF-PV-003/004).

Un règlement relie un paiement d'une dépense à la prévision de cette dépense :
le montant appliqué est converti dans la devise de la prévision, le total réglé
est suivi, et la prévision passe à `REALISEE` quand le total atteint le montant
prévu. Un dépassement reste suivi sans forcer l'égalité prévu/réel.

Ce module est appelé dans la même transaction que la création du paiement :
par `ServiceSaisie.depense_dans_session` (OPE-02, PRV-09), par
`ServiceSaisieAvancee.creer_paiement` (OPE-05) et par la qualification en
dépense (OPE-10).
"""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.errors import ErreurMetier, non_trouve
from app.core.money import lire_taux
from app.repositories.historique import HistoriqueRepository
from app.services.taux import convertir_montant

ETATS_OUVERTS = ("PREVUE", "REPORTEE", "EN_RETARD")


def prevision_lire(s: Session, prevision_id: int) -> dict:
    ligne = s.execute(text(
        "SELECT id, libelle, montant_mineur, devise_code, date_echeance, etat, recurrence_id "
        "FROM prevision WHERE id = :id"
    ), {"id": prevision_id}).mappings().first()
    if ligne is None:
        raise non_trouve("Prévision", prevision_id)
    return dict(ligne)


def verifier_ligable(s: Session, prevision_id: int) -> dict:
    """Une dépense ne peut se lier qu'à une prévision ouverte (PRV-09 / OPE-02)."""
    prevision = prevision_lire(s, prevision_id)
    if prevision["etat"] not in ETATS_OUVERTS:
        raise ErreurMetier(
            "ETAT_INVALIDE",
            f"Cette prévision est {prevision['etat']} : elle ne peut plus recevoir de règlement.",
        )
    return prevision


def montant_paye(s: Session, prevision_id: int) -> int:
    r = s.execute(text(
        "SELECT COALESCE(CAST(SUM(montant_applique_mineur) AS BIGINT), 0) FROM prevision_reglement "
        "WHERE prevision_id = :id"
    ), {"id": prevision_id}).scalar_one()
    return int(r)


def appliquer_reglement(
    s: Session, *, prevision_id: int, paiement_id: int, depense_id: int,
    montant_impute: int, devise_imputee: str, taux_texte: str | None,
) -> int:
    """Enregistre le règlement d'un paiement déjà créé ; renvoie le montant appliqué
    dans la devise de la prévision. Met à jour l'état de la prévision."""
    prevision = prevision_lire(s, prevision_id)
    applique = montant_impute
    conversion_id = None
    if devise_imputee != prevision["devise_code"]:
        ponctuel = lire_taux(taux_texte) if taux_texte else None
        conversion = convertir_montant(s, montant_impute, devise_imputee,
                                       prevision["devise_code"], ponctuel)
        applique = conversion.montant_cible_mineur
        conversion_id = int(s.execute(text(
            "INSERT INTO conversion "
            "(operation_id, devise_source, montant_source_mineur, devise_cible, "
            "montant_cible_mineur, devise_base_taux, taux_x10000, origine_taux, taux_change_id) "
            "VALUES (:operation, :source, :montant_source, :cible, :montant_cible, "
            ":base, :taux, :origine, :taux_id) RETURNING id"
        ), {"operation": depense_id, "source": devise_imputee,
            "montant_source": montant_impute, "cible": prevision["devise_code"],
            "montant_cible": applique, "base": "USD", "taux": conversion.taux_x10000,
            "origine": "SAISI" if ponctuel is not None else "COURANT",
            "taux_id": None if conversion.taux is None else conversion.taux.id}).scalar_one())
    s.execute(text(
        "INSERT INTO prevision_reglement "
        "(prevision_id, paiement_id, depense_id, montant_applique_mineur, conversion_id) "
        "VALUES (:prevision, :paiement, :depense, :applique, :conversion)"
    ), {"prevision": prevision_id, "paiement": paiement_id, "depense": depense_id,
        "applique": applique, "conversion": conversion_id})
    total = montant_paye(s, prevision_id)
    if total >= int(prevision["montant_mineur"]) and prevision["etat"] in ETATS_OUVERTS:
        s.execute(text(
            "UPDATE prevision SET etat = 'REALISEE' WHERE id = :id AND etat IN ('PREVUE', 'REPORTEE', 'EN_RETARD')"
        ), {"id": prevision_id})
        HistoriqueRepository(s).journaliser(
            "MODIFICATION", "prevision", prevision_id,
            ancienne={"etat": prevision["etat"]},
            nouvelle={"etat": "REALISEE", "montant_paye_mineur": total,
                      "devise": prevision["devise_code"], "paiement_id": paiement_id})
    return applique
