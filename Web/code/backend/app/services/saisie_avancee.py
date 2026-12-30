"""Saisie avancée : paiements (OPE-05/06), remboursements de dépense (OPE-07),
« À qualifier » et qualification (OPE-08 à OPE-10), doublons (OPE-11/12).

La base stocke les opérations provisoires sous le type `INCONNU` ; le contrat les
expose sous `A_QUALIFIER` (voir INC-23). Le mapping se fait à la frontière de l'API.
"""
from __future__ import annotations

from collections.abc import Callable
from datetime import date, datetime

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import BaseDonnees
from app.core.errors import ErreurMetier, non_trouve, validation
from app.core.money import ecrire_montant, lire_montant, lire_taux
from app.core.pagination import decoder_curseur, page, verifier_limite
from app.repositories.dettes import DettesRepository
from app.repositories.historique import HistoriqueRepository
from app.repositories.historique_operations import HistoriqueOperationsRepository
from app.repositories.parametres import DeviseRepository, ParametreRepository
from app.repositories.saisie import SaisieRepository
from app.repositories.saisie_avancee import SaisieAvanceeRepository
from app.repositories.sources import SourceFinancementRepository
from app.schemas.historique import PaiementSortie
from app.schemas.saisie import OperationDetailSortie
from app.schemas.saisie_avancee import (
    AQualifierEntree, AQualifierSortie, DecisionDoublonEntree, DoublonDecisionSortie,
    DoublonSortie, ListeAQualifier, OperationCompareeSortie, PaiementEntree, QualificationEntree, RemboursementDepenseEntree,
)
from app.services.historique_operations import ServiceHistoriqueOperations
from app.services.saisie import ServiceSaisie, descriptions_similaires, detail_paiements
from app.services.reglements import appliquer_reglement, verifier_ligable
from app.services.taux import convertir_montant
from app.utils.temps import iso_utc

TYPE_API_A_QUALIFIER = "A_QUALIFIER"


class ServiceSaisieAvancee:
    def __init__(self, db: BaseDonnees, horloge: Callable[[], datetime]) -> None:
        self.db = db
        self.horloge = horloge

    def _saisie(self) -> ServiceSaisie:
        return ServiceSaisie(self.db, self.horloge)

    def _historique(self) -> ServiceHistoriqueOperations:
        return ServiceHistoriqueOperations(self.db, self.horloge)

    # ---------- OPE-05/06 : paiements d'une dépense ----------

    def paiements(self, depense_id: int) -> list[PaiementSortie]:
        with self.db.lecture() as s:
            operation = SaisieRepository(s).operation(depense_id)
            if operation is None or operation["type_operation"] != "DEPENSE":
                raise non_trouve("Dépense", depense_id)
            lignes, _, _ = detail_paiements(s, depense_id, operation["devise_code"])
            return [PaiementSortie(**ligne) for ligne in lignes]

    def _conversion(self, s: Session, montant: int, source: str, cible: str, taux_texte: str | None):
        """(montant converti, taux_x10000, taux, ponctuel) ; identité si même devise."""
        if source == cible:
            return montant, None, None, None
        ponctuel = lire_taux(taux_texte) if taux_texte else None
        conversion = convertir_montant(s, montant, source, cible, ponctuel)
        return conversion.montant_cible_mineur, conversion.taux_x10000, conversion.taux, ponctuel

    def _inserer_conversion(self, s: Session, operation_id: int, source: str, montant_source: int,
                            cible: str, montant_cible: int, taux_x: int, taux_obj, ponctuel) -> int:
        return int(s.execute(text(
            "INSERT INTO conversion "
            "(operation_id, devise_source, montant_source_mineur, devise_cible, "
            "montant_cible_mineur, devise_base_taux, taux_x10000, origine_taux, taux_change_id) "
            "VALUES (:operation, :source, :montant_source, :cible, :montant_cible, "
            ":base, :taux, :origine, :taux_id) RETURNING id"
        ), {"operation": operation_id, "source": source, "montant_source": montant_source,
            "cible": cible, "montant_cible": montant_cible,
            "base": "USD", "taux": taux_x,
            "origine": "SAISI" if ponctuel is not None else "COURANT",
            "taux_id": None if taux_obj is None else taux_obj.id}).scalar_one())

    def _montant_dict(self, s: Session, montant_mineur: int, devise: str) -> dict:
        return {"montant": ecrire_montant(montant_mineur, DeviseRepository(s).toutes()[devise].decimales),
                "devise": devise}

    def _excedent_remboursement(self, s: Session, restant: int, applique_total: int, devise: str) -> ErreurMetier:
        return ErreurMetier("EXCEDENT_REMBOURSEMENT",
                            "Le remboursement dépasse le montant restant.",
                            {"restant_remboursable": self._montant_dict(s, max(0, restant), devise),
                             "excedent": self._montant_dict(s, applique_total - restant, devise),
                             "demande": self._montant_dict(s, applique_total, devise)})

    def creer_paiement(self, depense_id: int, entree: PaiementEntree) -> PaiementSortie:
        saisie = self._saisie()
        with self.db.ecriture() as s:
            ligne = SaisieRepository(s).operation(depense_id)
            if ligne is None or ligne["type_operation"] != "DEPENSE":
                raise non_trouve("Dépense", depense_id)
            if ligne["statut"] == "ANNULEE":
                raise ErreurMetier("OPERATION_ANNULEE", "Cette dépense est annulée.")
            mouvements = SaisieRepository(s).mouvements(depense_id)
            if not mouvements:
                raise ErreurMetier("ETAT_INVALIDE", "Cette dépense n'a aucun mouvement de compte.")
            compte_id = int(mouvements[0]["compte_id"])
            saisie._compte(s, compte_id)
            infos = saisie._devise_tenue(s, compte_id, entree.devise)
            montant_paye = lire_montant(entree.montant, infos["decimales"])
            deja_regle = int(s.execute(text(
                "SELECT COALESCE(CAST(SUM(montant_mineur) AS BIGINT), 0) FROM paiement WHERE depense_id = :id"
            ), {"id": depense_id}).scalar_one())
            restant = int(ligne["montant_mineur"]) - deja_regle
            solde = SaisieRepository(s).solde(compte_id, entree.devise)
            if solde < montant_paye:
                s.execute(text(
                    "INSERT INTO action_refusee "
                    "(type_operation, compte_id, montant_mineur, devise_code, motif_refus) "
                    "VALUES ('DEPENSE', :compte, :montant, :devise, 'FONDS_INSUFFISANTS')"
                ), {"compte": compte_id, "montant": montant_paye, "devise": entree.devise})
                s.commit()
                raise ErreurMetier("FONDS_INSUFFISANTS", "Fonds insuffisants pour ce paiement.",
                                   {"compte_id": compte_id, "devise": entree.devise,
                                    "disponible": ecrire_montant(solde, infos["decimales"]),
                                    "demande": ecrire_montant(montant_paye, infos["decimales"])})
            paiement_id, impute = saisie._creer_paiement(
                s, depense_id, compte_id, ligne["devise_code"], int(ligne["montant_mineur"]),
                entree.devise, montant_paye, entree.taux,
                entree.date_paiement or iso_utc(self.horloge()), entree.sources, solde,
                max(0, restant), mouvements=True)
            HistoriqueRepository(s).journaliser(
                "AUTRE", "paiement", paiement_id,
                nouvelle={"paiement_id": paiement_id, "depense_id": depense_id,
                          "montant_impute_mineur": impute, "devise_depense": ligne["devise_code"]})
            prevision_id = s.execute(text(
                "SELECT prevision_id FROM depense WHERE operation_id = :id"
            ), {"id": depense_id}).scalar_one()
            if prevision_id is not None:
                appliquer_reglement(
                    s, prevision_id=int(prevision_id), paiement_id=paiement_id,
                    depense_id=depense_id, montant_impute=impute,
                    devise_imputee=ligne["devise_code"], taux_texte=entree.taux)
            lignes, _, _ = detail_paiements(s, depense_id, ligne["devise_code"])
            return PaiementSortie(**next(l for l in lignes if l["id"] == paiement_id))

    # ---------- OPE-07 : remboursement de dépense ----------

    def remboursement_depense(self, depense_id: int, entree: RemboursementDepenseEntree) -> OperationDetailSortie:
        saisie = self._saisie()
        with self.db.ecriture() as s:
            ligne = SaisieRepository(s).operation(depense_id)
            if ligne is None or ligne["type_operation"] != "DEPENSE":
                raise non_trouve("Dépense", depense_id)
            if ligne["statut"] == "ANNULEE":
                raise ErreurMetier("OPERATION_ANNULEE", "Cette dépense est annulée.")
            saisie._compte(s, entree.compte_id)
            infos = saisie._devise_tenue(s, entree.compte_id, entree.devise)
            montant_recu = lire_montant(entree.montant, infos["decimales"])
            devise_depense = ligne["devise_code"]
            applique_total, taux_x, taux_obj, ponctuel = self._conversion(
                s, montant_recu, entree.devise, devise_depense, entree.taux)
            restant = int(s.execute(text(
                "SELECT net_mineur FROM v_depense_nette WHERE depense_id = :id"
            ), {"id": depense_id}).scalar_one())
            if applique_total > restant:
                if entree.excedent == "REFUSER" or restant <= 0:
                    raise self._excedent_remboursement(s, restant, applique_total, devise_depense)
                applique = restant
                applique_recu, _, _, _ = self._conversion(s, applique, devise_depense, entree.devise, entree.taux)
                montant_inconnu = max(0, montant_recu - applique_recu)
            else:
                applique = applique_total
                applique_recu = montant_recu
                montant_inconnu = 0

            date_operation = entree.date_operation or iso_utc(self.horloge())
            operation_id = int(s.execute(text(
                "INSERT INTO operation "
                "(type_operation, date_operation, description, montant_mineur, devise_code) "
                "VALUES ('REMBOURSEMENT_DEPENSE', :date, :description, :montant, :devise) RETURNING id"
            ), {"date": date_operation, "description": entree.description,
                "montant": montant_recu, "devise": entree.devise}).scalar_one())
            conversion_id = None
            if entree.devise != devise_depense:
                conversion_id = self._inserer_conversion(
                    s, operation_id, entree.devise, applique_recu, devise_depense, applique,
                    taux_x, taux_obj, ponctuel)
            s.execute(text(
                "INSERT INTO remboursement_depense "
                "(operation_id, depense_id, montant_applique_mineur, conversion_id) "
                "VALUES (:operation, :depense, :applique, :conversion)"
            ), {"operation": operation_id, "depense": depense_id,
                "applique": applique, "conversion": conversion_id})
            s.execute(text(
                "INSERT INTO mouvement_compte "
                "(operation_id, compte_id, montant_mineur, devise_code, date_valeur) "
                "VALUES (:operation, :compte, :montant, :devise, :date)"
            ), {"operation": operation_id, "compte": entree.compte_id,
                "montant": applique_recu, "devise": entree.devise, "date": date_operation})
            if applique_recu > 0:
                SourceFinancementRepository(s).creer(
                    entree.compte_id, operation_id, "AUTRE", applique_recu,
                    entree.devise, "Remboursement de dépense")
            if montant_inconnu > 0:
                inconnu_id = int(s.execute(text(
                    "INSERT INTO operation "
                    "(type_operation, date_operation, description, montant_mineur, devise_code) "
                    "VALUES ('INCONNU', :date, 'Excédent de remboursement à qualifier', :montant, :devise) RETURNING id"
                ), {"date": date_operation, "montant": montant_inconnu,
                    "devise": entree.devise}).scalar_one())
                s.execute(text(
                    "INSERT INTO mouvement_compte "
                    "(operation_id, compte_id, montant_mineur, devise_code, date_valeur) "
                    "VALUES (:operation, :compte, :montant, :devise, :date)"
                ), {"operation": inconnu_id, "compte": entree.compte_id,
                    "montant": montant_inconnu, "devise": entree.devise, "date": date_operation})
                s.execute(text(
                    "INSERT INTO lien_operation "
                    "(operation_origine_id, operation_liee_id, type_lien) "
                    "VALUES (:origine, :liee, 'EXCEDENT_DE')"
                ), {"origine": operation_id, "liee": inconnu_id})
            HistoriqueRepository(s).journaliser(
                "CREATION", "remboursement_depense", operation_id,
                nouvelle={"depense_id": depense_id, "montant_applique_mineur": applique,
                          "devise_depense": devise_depense, "devise_recue": entree.devise})
            return saisie._sortie(s, operation_id)

    # ---------- OPE-08/09 : opérations « À qualifier » ----------

    def a_qualifier_creer(self, entree: AQualifierEntree) -> OperationDetailSortie:
        saisie = self._saisie()
        with self.db.ecriture() as s:
            saisie._compte(s, entree.compte_id)
            devise = saisie._devise_tenue(s, entree.compte_id, entree.devise)
            montant = lire_montant(entree.montant, devise["decimales"])
            if entree.sens == "SORTIE":
                solde = SaisieRepository(s).solde(entree.compte_id, entree.devise)
                if solde < montant:
                    raise ErreurMetier("FONDS_INSUFFISANTS", "Fonds insuffisants pour cette opération.",
                                       {"compte_id": entree.compte_id, "devise": entree.devise,
                                        "disponible": ecrire_montant(solde, devise["decimales"]),
                                        "demande": ecrire_montant(montant, devise["decimales"])})
            date = entree.date_operation or iso_utc(self.horloge())
            signe = montant if entree.sens == "ENTREE" else -montant
            resultat = s.execute(text(
                "INSERT INTO operation (type_operation, date_operation, description, note, montant_mineur, devise_code) "
                "VALUES ('INCONNU', :date, :description, :note, :montant, :devise) RETURNING id"
            ), {"date": date, "description": entree.description, "note": entree.note,
                "montant": montant, "devise": entree.devise})
            operation_id = int(resultat.scalar_one())
            s.execute(text(
                "INSERT INTO mouvement_compte (operation_id, compte_id, montant_mineur, devise_code, date_valeur) "
                "VALUES (:operation, :compte, :montant, :devise, :date)"
            ), {"operation": operation_id, "compte": entree.compte_id,
                "montant": signe, "devise": entree.devise, "date": date})
            HistoriqueRepository(s).journaliser(
                "AUTRE", "operation", operation_id,
                nouvelle={"operation_id": operation_id, "sens": entree.sens, "montant_mineur": montant})
            detail = saisie._sortie(s, operation_id)
            detail.operation.type_operation = TYPE_API_A_QUALIFIER
            return detail

    def a_qualifier_lister(self, *, limite: int | None, curseur: str | None) -> ListeAQualifier:
        limite = verifier_limite(limite)
        decoder = decoder_curseur(curseur, (int,))
        apres_id = None if decoder is None else decoder[0]
        historique = self._historique()
        with self.db.lecture() as s:
            lignes = SaisieAvanceeRepository(s).a_qualifier_lister(apres_id, limite + 1)
            gardees, suivant = page(lignes, limite, lambda r: [r["id"]])
            elements = []
            for ligne in gardees:
                sortie = historique._sortie_operation(s, ligne)
                elements.append(AQualifierSortie(
                    **sortie.model_dump(),
                    sens="ENTREE" if ligne["signe_mineur"] > 0 else "SORTIE",
                ))
            return ListeAQualifier(elements=elements, curseur_suivant=suivant)

    # ---------- OPE-10 : qualification complète (UC-020) ----------

    _CHAMPS_QUALIFICATION = (
        "categorie_id", "nature", "tiers_id", "prevision_id", "compte_contrepartie_id",
        "devise_contrepartie", "taux", "depense_id", "engagement_id", "echeance",
    )
    _CHAMPS_AUTORISES = {
        "REVENU": {"categorie_id", "nature", "tiers_id"},
        "DEPENSE": {"categorie_id", "nature", "prevision_id"},
        "TRANSFERT": {"compte_contrepartie_id", "devise_contrepartie", "taux"},
        "REMBOURSEMENT_DEPENSE": {"depense_id", "taux"},
        "REMBOURSEMENT_ENGAGEMENT": {"engagement_id", "taux"},
        "ENGAGEMENT_INITIAL": {"tiers_id", "echeance"},
    }
    _CHAMPS_REQUIS = {
        "REVENU": ("categorie_id", "nature"),
        "DEPENSE": ("categorie_id", "nature"),
        "TRANSFERT": ("compte_contrepartie_id",),
        "REMBOURSEMENT_DEPENSE": ("depense_id",),
        "REMBOURSEMENT_ENGAGEMENT": ("engagement_id",),
        "ENGAGEMENT_INITIAL": ("tiers_id",),
    }

    def qualifier(self, operation_id: int, entree: QualificationEntree) -> OperationDetailSortie:
        saisie = self._saisie()
        with self.db.ecriture() as s:
            ligne = SaisieRepository(s).operation(operation_id)
            if ligne is None:
                raise non_trouve("Opération", operation_id)
            if ligne["statut"] == "ANNULEE":
                raise ErreurMetier("OPERATION_ANNULEE", "Cette opération est annulée.")
            if ligne["type_operation"] != "INCONNU":
                raise ErreurMetier("ETAT_INVALIDE", "Cette opération est déjà qualifiée.")

            type_cible = entree.type_operation
            for champ in self._CHAMPS_QUALIFICATION:
                if getattr(entree, champ) is not None and champ not in self._CHAMPS_AUTORISES[type_cible]:
                    raise validation(f"Le champ {champ} ne s'applique pas à une qualification en {type_cible}.", champ)
            for champ in self._CHAMPS_REQUIS[type_cible]:
                if getattr(entree, champ) is None:
                    raise validation(f"Le champ {champ} est requis pour qualifier en {type_cible}.", champ)

            mouvement = s.execute(text(
                "SELECT id, compte_id, montant_mineur, devise_code, date_valeur "
                "FROM mouvement_compte WHERE operation_id = :id ORDER BY id LIMIT 1"
            ), {"id": operation_id}).mappings().first()
            if mouvement is None:
                raise ErreurMetier("ETAT_INVALIDE", "Cette opération n'a aucun mouvement de compte.")
            compte_op = int(mouvement["compte_id"])
            devise_op = ligne["devise_code"]
            montant_op = int(ligne["montant_mineur"])
            sens = "ENTREE" if int(mouvement["montant_mineur"]) > 0 else "SORTIE"
            date_op = ligne["date_operation"]
            depot_dettes = DettesRepository(s)

            # Le type est changé avant les insertions spécialisées : les
            # triggers D-03 exigent le type final sur l'opération.
            s.execute(text(
                "UPDATE operation SET type_operation = :type, motif_modification = :motif WHERE id = :id"
            ), {"type": type_cible, "motif": f"Qualification en {type_cible}", "id": operation_id})

            if type_cible == "REVENU":
                if sens != "ENTREE":
                    raise validation("Un revenu est une entrée d'argent.", "type_operation")
                if entree.nature not in ("REGULIER", "EXCEPTIONNEL"):
                    raise validation("Nature de revenu invalide.", "nature")
                saisie._categorie(s, entree.categorie_id, "REVENU")
                if entree.tiers_id is not None and depot_dettes.tiers_lire(entree.tiers_id) is None:
                    raise non_trouve("Tiers", entree.tiers_id)
                s.execute(text(
                    "INSERT INTO revenu (operation_id, categorie_id, nature, tiers_id) "
                    "VALUES (:op, :cat, :nature, :tiers)"
                ), {"op": operation_id, "cat": entree.categorie_id,
                    "nature": entree.nature, "tiers": entree.tiers_id})
                SourceFinancementRepository(s).creer(
                    compte_op, operation_id, "REVENU", montant_op, devise_op,
                    ligne["description"] or "Revenu qualifié")

            elif type_cible == "DEPENSE":
                if sens != "SORTIE":
                    raise validation("Une dépense est une sortie d'argent.", "type_operation")
                if entree.nature not in ("NECESSAIRE", "UTILE", "EVITABLE", "IMPULSIVE"):
                    raise validation("Nature de dépense invalide.", "nature")
                saisie._categorie(s, entree.categorie_id, "DEPENSE")
                if entree.prevision_id is not None:
                    verifier_ligable(s, entree.prevision_id)
                s.execute(text(
                    "INSERT INTO depense (operation_id, categorie_id, nature, prevision_id) "
                    "VALUES (:op, :cat, :nature, :prevision)"
                ), {"op": operation_id, "cat": entree.categorie_id,
                    "nature": entree.nature, "prevision": entree.prevision_id})
                solde_actuel = SaisieRepository(s).solde(compte_op, devise_op)
                paiement_id, impute = saisie._creer_paiement(
                    s, operation_id, compte_op, devise_op, montant_op, devise_op, montant_op,
                    None, date_op, None, solde_actuel + montant_op, montant_op, mouvements=False)
                if entree.prevision_id is not None:
                    appliquer_reglement(
                        s, prevision_id=entree.prevision_id, paiement_id=paiement_id,
                        depense_id=operation_id, montant_impute=impute,
                        devise_imputee=devise_op, taux_texte=entree.taux)

            elif type_cible == "TRANSFERT":
                contrepartie = saisie._compte(s, entree.compte_contrepartie_id)
                contrepartie_id = int(contrepartie[0])
                if contrepartie_id == compte_op:
                    raise validation("Le compte de contrepartie doit être différent du compte d'origine.",
                                     "compte_contrepartie_id")
                devise_c = entree.devise_contrepartie or devise_op
                infos_c = saisie._devise_tenue(s, contrepartie_id, devise_c)
                if sens == "ENTREE":
                    montant_contrepartie, taux_x, taux_obj, ponctuel = self._conversion(
                        s, montant_op, devise_op, devise_c, entree.taux)
                    solde_c = SaisieRepository(s).solde(contrepartie_id, devise_c)
                    if solde_c < montant_contrepartie:
                        raise ErreurMetier("FONDS_INSUFFISANTS",
                                           "Fonds insuffisants sur le compte de contrepartie.",
                                           {"compte_id": contrepartie_id, "devise": devise_c,
                                            "disponible": ecrire_montant(solde_c, infos_c["decimales"]),
                                            "demande": ecrire_montant(montant_contrepartie, infos_c["decimales"])})
                    s.execute(text(
                        "INSERT INTO transfert "
                        "(operation_id, compte_source_id, devise_source_code, compte_destination_id, devise_destination_code) "
                        "VALUES (:op, :source, :devise_source, :destination, :devise_destination)"
                    ), {"op": operation_id, "source": contrepartie_id, "devise_source": devise_c,
                        "destination": compte_op, "devise_destination": devise_op})
                    s.execute(text(
                        "INSERT INTO mouvement_compte "
                        "(operation_id, compte_id, montant_mineur, devise_code, date_valeur) "
                        "VALUES (:op, :compte, :montant, :devise, :date)"
                    ), {"op": operation_id, "compte": contrepartie_id,
                        "montant": -montant_contrepartie, "devise": devise_c, "date": date_op})
                    SourceFinancementRepository(s).creer(
                        compte_op, operation_id, "AUTRE", montant_op, devise_op, "Transfert reçu")
                    if devise_c != devise_op:
                        self._inserer_conversion(s, operation_id, devise_c, montant_contrepartie,
                                                 devise_op, montant_op, taux_x, taux_obj, ponctuel)
                else:
                    montant_destination, taux_x, taux_obj, ponctuel = self._conversion(
                        s, montant_op, devise_op, devise_c, entree.taux)
                    s.execute(text(
                        "INSERT INTO transfert "
                        "(operation_id, compte_source_id, devise_source_code, compte_destination_id, devise_destination_code) "
                        "VALUES (:op, :source, :devise_source, :destination, :devise_destination)"
                    ), {"op": operation_id, "source": compte_op, "devise_source": devise_op,
                        "destination": contrepartie_id, "devise_destination": devise_c})
                    s.execute(text(
                        "INSERT INTO mouvement_compte "
                        "(operation_id, compte_id, montant_mineur, devise_code, date_valeur) "
                        "VALUES (:op, :compte, :montant, :devise, :date)"
                    ), {"op": operation_id, "compte": contrepartie_id,
                        "montant": montant_destination, "devise": devise_c, "date": date_op})
                    SourceFinancementRepository(s).creer(
                        contrepartie_id, operation_id, "AUTRE", montant_destination, devise_c, "Transfert reçu")
                    if devise_c != devise_op:
                        self._inserer_conversion(s, operation_id, devise_op, montant_op,
                                                 devise_c, montant_destination, taux_x, taux_obj, ponctuel)

            elif type_cible == "REMBOURSEMENT_DEPENSE":
                if sens != "ENTREE":
                    raise validation("Un remboursement de dépense est une entrée d'argent.", "type_operation")
                cible = SaisieRepository(s).operation(entree.depense_id)
                if cible is None or cible["type_operation"] != "DEPENSE":
                    raise non_trouve("Dépense", entree.depense_id)
                if cible["statut"] == "ANNULEE":
                    raise ErreurMetier("OPERATION_ANNULEE", "La dépense cible est annulée.")
                applique, taux_x, taux_obj, ponctuel = self._conversion(
                    s, montant_op, devise_op, cible["devise_code"], entree.taux)
                restant = int(s.execute(text(
                    "SELECT net_mineur FROM v_depense_nette WHERE depense_id = :id"
                ), {"id": entree.depense_id}).scalar_one())
                if applique > restant:
                    raise self._excedent_remboursement(s, restant, applique, cible["devise_code"])
                conversion_id = None
                if devise_op != cible["devise_code"]:
                    conversion_id = self._inserer_conversion(
                        s, operation_id, devise_op, montant_op, cible["devise_code"], applique,
                        taux_x, taux_obj, ponctuel)
                s.execute(text(
                    "INSERT INTO remboursement_depense "
                    "(operation_id, depense_id, montant_applique_mineur, conversion_id) "
                    "VALUES (:op, :depense, :applique, :conversion)"
                ), {"op": operation_id, "depense": entree.depense_id,
                    "applique": applique, "conversion": conversion_id})

            elif type_cible == "REMBOURSEMENT_ENGAGEMENT":
                engagement = depot_dettes.engagement_lire(entree.engagement_id)
                if engagement is None:
                    raise non_trouve("Engagement", entree.engagement_id)
                if engagement["statut"] != "EN_COURS":
                    raise ErreurMetier("ETAT_INVALIDE", "Cet engagement n'est pas en cours.")
                sens_attendu = "ENTREE" if engagement["sens"] == "CREANCE" else "SORTIE"
                if sens != sens_attendu:
                    raise validation(
                        "Le sens de l'opération ne correspond pas à cet engagement.", "engagement_id")
                applique, taux_x, taux_obj, ponctuel = self._conversion(
                    s, montant_op, devise_op, engagement["devise_code"], entree.taux)
                restant = depot_dettes.engagement_restant(entree.engagement_id)
                if applique > restant:
                    raise self._excedent_remboursement(s, restant, applique, engagement["devise_code"])
                conversion_id = None
                if devise_op != engagement["devise_code"]:
                    conversion_id = self._inserer_conversion(
                        s, operation_id, devise_op, montant_op, engagement["devise_code"], applique,
                        taux_x, taux_obj, ponctuel)
                depot_dettes.remboursement_ajouter(operation_id, entree.engagement_id, applique, conversion_id)
                depot_dettes.engagement_solder_si_necessaire(entree.engagement_id)

            elif type_cible == "ENGAGEMENT_INITIAL":
                tiers = depot_dettes.tiers_lire(entree.tiers_id)
                if tiers is None:
                    raise non_trouve("Tiers", entree.tiers_id)
                if not tiers["actif"]:
                    raise validation("Le tiers est désactivé.", "tiers_id")
                echeance = None
                if entree.echeance:
                    try:
                        echeance = date.fromisoformat(entree.echeance).isoformat()
                    except ValueError:
                        raise validation("Échéance invalide (format AAAA-MM-JJ).", "echeance") from None
                sens_engagement = "DETTE" if sens == "ENTREE" else "CREANCE"
                engagement_id = depot_dettes.engagement_creer(
                    sens_engagement, entree.tiers_id, montant_op, devise_op,
                    date_op[:10], echeance, operation_id, ligne["description"])
                if sens_engagement == "DETTE":
                    SourceFinancementRepository(s).creer(
                        compte_op, operation_id, "DETTE", montant_op, devise_op,
                        ligne["description"] or "Prêt reçu")
                HistoriqueRepository(s).journaliser(
                    "CREATION", "engagement", engagement_id,
                    nouvelle={"sens": sens_engagement, "tiers_id": entree.tiers_id,
                              "operation_initiale_id": operation_id})

            return saisie._sortie(s, operation_id)

    # ---------- OPE-11/12 : doublons potentiels ----------

    def _tolerance_doublon(self, s: Session) -> int:
        parametre = ParametreRepository(s).lire("tolerance_doublon_jours")
        try:
            tolerance = int(parametre.valeur) if parametre else 1
        except (TypeError, ValueError):
            tolerance = 1
        return max(0, min(30, tolerance))

    def _paire_sortie(self, s: Session, a_id: int, b_id: int) -> tuple[OperationCompareeSortie, OperationCompareeSortie]:
        depot = HistoriqueOperationsRepository(s)
        historique = self._historique()
        ligne_a, ligne_b = depot.lire(a_id), depot.lire(b_id)
        def comparer(ligne: dict) -> OperationCompareeSortie:
            operation = historique._sortie_operation(s, ligne)
            return OperationCompareeSortie(**operation.model_dump(), note=ligne["note"])

        return comparer(ligne_a), comparer(ligne_b)

    def doublons_lister(self) -> list[DoublonSortie]:
        with self.db.lecture() as s:
            paires = SaisieAvanceeRepository(s).doublons_candidats(self._tolerance_doublon(s))
            elements = []
            for a_id, b_id in paires:
                operation_a, operation_b = self._paire_sortie(s, a_id, b_id)
                elements.append(DoublonSortie(
                    operation_a=operation_a, operation_b=operation_b,
                    description_similaire=descriptions_similaires(
                        operation_a.description, operation_b.description)))
            return elements

    def _reporter_champs(self, s: Session, originale: dict, copie: dict, champs: list[str]) -> None:
        """Reporte les champs complémentaires de la copie sur l'originale
        (EF-TR-038) : valeurs lues sur la copie, jamais envoyées par le client,
        montant de l'originale inchangé, reports journalisés."""
        def categorie_nature(operation_id: int):
            for table in ("revenu", "depense"):
                ligne = s.execute(text(
                    f"SELECT categorie_id, nature FROM {table} WHERE operation_id = :id"
                ), {"id": operation_id}).mappings().first()
                if ligne is not None:
                    return table, ligne["categorie_id"], ligne["nature"]
            return None, None, None

        table_copie, cat_copie, nat_copie = categorie_nature(int(copie["id"]))
        table_orig, cat_orig, nat_orig = categorie_nature(int(originale["id"]))
        motif = "Report de champs lors de la fusion d'un doublon"
        mises_a_jour_operation: dict[str, str] = {}
        nouvelle_categorie = None
        nouvelle_nature = None
        for champ in champs:
            if champ == "NOTE":
                if not (copie["note"] or "").strip():
                    raise validation("La copie ne porte pas de note à reporter.", "champs_a_reporter")
                mises_a_jour_operation["note"] = copie["note"]
            elif champ == "DESCRIPTION":
                if not (copie["description"] or "").strip():
                    raise validation("La copie ne porte pas de description à reporter.", "champs_a_reporter")
                mises_a_jour_operation["description"] = copie["description"]
            elif champ == "CATEGORIE":
                if (originale["type_operation"] not in ("REVENU", "DEPENSE")
                        or originale["type_operation"] != copie["type_operation"]
                        or cat_copie is None):
                    raise validation(
                        "La catégorie ne peut être reportée qu'entre opérations du même type classé.",
                        "champs_a_reporter")
                categorie = SaisieRepository(s).categorie(cat_copie)
                if (categorie is None or not categorie["active"]
                        or categorie["sens"] != originale["type_operation"]):
                    raise validation("La catégorie de la copie n'est pas active ou est incompatible.",
                                     "champs_a_reporter")
                nouvelle_categorie = cat_copie
            elif champ == "NATURE":
                valides = {"REVENU": {"REGULIER", "EXCEPTIONNEL"},
                           "DEPENSE": {"NECESSAIRE", "UTILE", "EVITABLE", "IMPULSIVE"}}
                if (originale["type_operation"] != copie["type_operation"]
                        or nat_copie not in valides.get(originale["type_operation"], set())):
                    raise validation(
                        "La nature ne peut être reportée qu'entre opérations du même type classé.",
                        "champs_a_reporter")
                nouvelle_nature = nat_copie
        if mises_a_jour_operation:
            affectations = ", ".join(f"{colonne} = :{colonne}" for colonne in mises_a_jour_operation)
            s.execute(text(
                f"UPDATE operation SET {affectations}, motif_modification = :motif WHERE id = :id"
            ), {**mises_a_jour_operation, "motif": motif, "id": int(originale["id"])})
        if nouvelle_categorie is not None or nouvelle_nature is not None:
            ancienne = {"categorie_id": cat_orig, "nature": nat_orig}
            nouvelle = {"categorie_id": nouvelle_categorie, "nature": nouvelle_nature}
            if nouvelle_categorie is not None:
                s.execute(text(
                    f"UPDATE {table_orig} SET categorie_id = :cat WHERE operation_id = :id"
                ), {"cat": nouvelle_categorie, "id": int(originale["id"])})
            if nouvelle_nature is not None:
                s.execute(text(
                    f"UPDATE {table_orig} SET nature = :nature WHERE operation_id = :id"
                ), {"nature": nouvelle_nature, "id": int(originale["id"])})
            HistoriqueRepository(s).journaliser(
                "MODIFICATION", "operation", int(originale["id"]),
                ancienne=ancienne, nouvelle=nouvelle, motif=motif)

    def doublon_decider(self, entree: DecisionDoublonEntree) -> DoublonDecisionSortie:
        if entree.operation_a_id == entree.operation_b_id:
            raise validation("Les deux opérations doivent être différentes.", "operation_b_id")
        champs = list(dict.fromkeys(entree.champs_a_reporter or []))
        if entree.decision == "LEGITIME" and champs:
            raise validation("Les champs à reporter exigent une fusion.", "champs_a_reporter")
        a_id, b_id = sorted((entree.operation_a_id, entree.operation_b_id))
        depot_avance = SaisieAvanceeRepository
        with self.db.ecriture() as s:
            depot = HistoriqueOperationsRepository(s)
            ligne_a = depot.lire(a_id)
            if ligne_a is None:
                raise non_trouve("Opération", a_id)
            ligne_b = depot.lire(b_id)
            if ligne_b is None:
                raise non_trouve("Opération", b_id)

            existante = depot_avance(s).decision_lire(a_id, b_id)
            if existante is not None:
                if existante == entree.decision:
                    operation_a, operation_b = self._paire_sortie(s, a_id, b_id)
                    return DoublonDecisionSortie(operation_a=operation_a, operation_b=operation_b,
                                                 decision=entree.decision)  # type: ignore[arg-type]
                raise validation("Ce doublon potentiel a déjà été décidé.", "decision")

            if ligne_a["statut"] == "ANNULEE" or ligne_b["statut"] == "ANNULEE":
                raise ErreurMetier("OPERATION_ANNULEE",
                                   "Une opération annulée ne peut pas être traitée comme doublon.")

            if entree.decision == "LEGITIME":
                s.execute(text(
                    "INSERT INTO decision_doublon (operation_a_id, operation_b_id, decision) "
                    "VALUES (:a, :b, 'LEGITIME')"
                ), {"a": a_id, "b": b_id})
                HistoriqueRepository(s).journaliser(
                    "AUTRE", "operation", a_id,
                    nouvelle={"operation_a_id": a_id, "operation_b_id": b_id, "decision": "LEGITIME"})
            else:
                # FUSIONNEE : l'opération la plus ancienne (a) est conservée, la plus
                # récente (b) est annulée avec un lien « doublon de ». Le montant de
                # l'originale ne change jamais (EF-TR-038). Les champs demandés sont
                # lus sur la copie et reportés sur l'originale, journalisés.
                if champs:
                    self._reporter_champs(s, ligne_a, ligne_b, champs)
                motif = f"Doublon confirmé : fusion avec l'opération {a_id}"
                s.execute(text(
                    "UPDATE operation SET statut = 'ANNULEE', annule_le = :date, motif_annulation = :motif "
                    "WHERE id = :id"
                ), {"date": iso_utc(self.horloge()), "motif": motif, "id": b_id})
                s.execute(text(
                    "INSERT INTO lien_operation (operation_origine_id, operation_liee_id, type_lien) "
                    "VALUES (:copie, :originale, 'DOUBLON_DE')"
                ), {"copie": b_id, "originale": a_id})
                s.execute(text(
                    "INSERT INTO decision_doublon (operation_a_id, operation_b_id, decision) "
                    "VALUES (:a, :b, 'FUSIONNEE')"
                ), {"a": a_id, "b": b_id})
                HistoriqueRepository(s).journaliser(
                    "ANNULATION", "operation", b_id, motif=motif,
                    ancienne={"statut": "ACTIVE"},
                    nouvelle={"statut": "ANNULEE", "doublon_de": a_id})

            operation_a, operation_b = self._paire_sortie(s, a_id, b_id)
            return DoublonDecisionSortie(operation_a=operation_a, operation_b=operation_b,
                                         decision=entree.decision)
