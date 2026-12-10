"""Saisie avancée : paiements (OPE-06), « À qualifier » (OPE-08/09), doublons (OPE-11/12).

La base stocke les opérations provisoires sous le type `INCONNU` ; le contrat les
expose sous `A_QUALIFIER` (voir INC-23). Le mapping se fait à la frontière de l'API.
"""
from __future__ import annotations

from collections.abc import Callable
from datetime import datetime

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import Database
from app.core.errors import ErreurMetier, non_trouve, validation
from app.core.money import ecrire_montant, lire_montant
from app.core.pagination import decoder_curseur, page, verifier_limite
from app.repositories.historique import HistoriqueRepository
from app.repositories.historique_operations import HistoriqueOperationsRepository
from app.repositories.parametres import DeviseRepository, ParametreRepository
from app.repositories.saisie import SaisieRepository
from app.repositories.saisie_avancee import SaisieAvanceeRepository
from app.schemas.historique import OperationSortie, PaiementSortie
from app.schemas.saisie import OperationDetailSortie
from app.schemas.saisie_avancee import (
    AQualifierEntree, AQualifierSortie, DecisionDoublonEntree, DoublonDecisionSortie,
    DoublonSortie, ListeAQualifier,
)
from app.services.historique_operations import ServiceHistoriqueOperations
from app.services.saisie import ServiceSaisie
from app.utils.temps import iso_utc

TYPE_API_A_QUALIFIER = "A_QUALIFIER"


class ServiceSaisieAvancee:
    def __init__(self, db: Database, horloge: Callable[[], datetime]) -> None:
        self.db = db
        self.horloge = horloge

    def _saisie(self) -> ServiceSaisie:
        return ServiceSaisie(self.db, self.horloge)

    def _historique(self) -> ServiceHistoriqueOperations:
        return ServiceHistoriqueOperations(self.db, self.horloge)

    # ---------- OPE-06 : paiements d'une dépense ----------

    def paiements(self, depense_id: int) -> list[PaiementSortie]:
        with self.db.lecture() as s:
            operation = SaisieRepository(s).operation(depense_id)
            if operation is None or operation["type_operation"] != "DEPENSE":
                raise non_trouve("Dépense", depense_id)
            decimales = DeviseRepository(s).toutes()[operation["devise_code"]].decimales
            return [
                PaiementSortie(
                    id=p["id"], depense_id=p["depense_id"], date_paiement=p["date_paiement"],
                    montant={"montant": ecrire_montant(p["montant_mineur"], decimales),
                             "devise": operation["devise_code"]},
                )
                for p in SaisieAvanceeRepository(s).paiements(depense_id)
            ]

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
                "VALUES ('INCONNU', :date, :description, :note, :montant, :devise)"
            ), {"date": date, "description": entree.description, "note": entree.note,
                "montant": montant, "devise": entree.devise})
            operation_id = int(resultat.lastrowid)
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

    # ---------- OPE-11/12 : doublons potentiels ----------

    def _tolerance_doublon(self, s: Session) -> int:
        parametre = ParametreRepository(s).lire("tolerance_doublon_jours")
        try:
            tolerance = int(parametre.valeur) if parametre else 1
        except (TypeError, ValueError):
            tolerance = 1
        return max(0, min(30, tolerance))

    def _paire_sortie(self, s: Session, a_id: int, b_id: int) -> tuple[OperationSortie, OperationSortie]:
        depot = HistoriqueOperationsRepository(s)
        historique = self._historique()
        ligne_a, ligne_b = depot.lire(a_id), depot.lire(b_id)
        return historique._sortie_operation(s, ligne_a), historique._sortie_operation(s, ligne_b)

    def doublons_lister(self) -> list[DoublonSortie]:
        with self.db.lecture() as s:
            paires = SaisieAvanceeRepository(s).doublons_candidats(self._tolerance_doublon(s))
            elements = []
            for a_id, b_id in paires:
                operation_a, operation_b = self._paire_sortie(s, a_id, b_id)
                elements.append(DoublonSortie(operation_a=operation_a, operation_b=operation_b))
            return elements

    def doublon_decider(self, entree: DecisionDoublonEntree) -> DoublonDecisionSortie:
        if entree.operation_a_id == entree.operation_b_id:
            raise validation("Les deux opérations doivent être différentes.", "operation_b_id")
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
                # l'originale ne change jamais (EF-TR-038). Aucun champ n'est reporté :
                # le corps OPE-12 ne le permet pas (voir INC-25).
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
