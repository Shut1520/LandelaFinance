"""Saisie des revenus, dépenses et transferts (OPE-01 à OPE-04)."""
from __future__ import annotations

from collections.abc import Callable
from datetime import datetime

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import Database
from app.core.errors import ErreurMetier, non_trouve, validation
from app.core.money import ecrire_montant, lire_montant, lire_taux
from app.repositories.parametres import DeviseRepository
from app.repositories.historique import HistoriqueRepository
from app.repositories.saisie import SaisieRepository
from app.repositories.sources import SourceFinancementRepository
from app.repositories.epargne import EpargneRepository
from app.services.taux import convertir_montant
from app.schemas.saisie import (
    DepenseEntree, OperationDetailSortie, OperationSortie, RevenuEntree,
    SimulationEntree, TransfertEntree,
)
from app.utils.temps import iso_utc


class ServiceSaisie:
    def __init__(self, db: Database, horloge: Callable[[], datetime]) -> None:
        self.db = db
        self.horloge = horloge

    def _compte(self, s: Session, compte_id: int) -> tuple:
        compte = SaisieRepository(s).compte(compte_id)
        if compte is None:
            raise non_trouve("Compte", compte_id)
        if not compte[2]:
            raise ErreurMetier("COMPTE_INACTIF", "Ce compte est désactivé : réactivez-le pour saisir une opération.")
        return compte

    def _devise_tenue(self, s: Session, compte_id: int, code: str) -> dict:
        devise = DeviseRepository(s).toutes().get(code)
        if devise is None or not devise.active:
            raise validation("Devise inconnue ou inactive.", "devise")
        if not SaisieRepository(s).tient(compte_id, code):
            raise ErreurMetier("DEVISE_NON_TENUE", "Le compte ne tient pas cette devise.", {"champ": "devise", "devise": code})
        return {"decimales": devise.decimales}

    def _categorie(self, s: Session, categorie_id: int, sens: str) -> dict:
        categorie = SaisieRepository(s).categorie(categorie_id)
        if categorie is None:
            raise non_trouve("Catégorie", categorie_id)
        if not categorie["active"] or categorie["sens"] != sens:
            raise validation("Catégorie inactive ou incompatible avec ce type d'opération.", "categorie_id")
        return categorie

    def _sortie(self, s: Session, operation_id: int) -> OperationDetailSortie:
        depot = SaisieRepository(s)
        ligne = depot.operation(operation_id)
        if ligne is None:
            raise non_trouve("Opération", operation_id)
        devises = DeviseRepository(s).toutes()
        decimales = devises[ligne["devise_code"]].decimales
        categorie = None
        nature = None
        if ligne["type_operation"] == "REVENU":
            revenu = s.execute(text(
                "SELECT categorie_id, nature FROM revenu WHERE operation_id = :id"
            ), {"id": operation_id}).mappings().first()
            if revenu:
                cat = depot.categorie(revenu["categorie_id"])
                categorie = {
                    "id": cat["id"], "nom": cat["nom"], "sens": cat["sens"],
                    "personnalisee": bool(cat["personnalisee"]), "active": bool(cat["active"]),
                } if cat else None
                nature = revenu["nature"]
        elif ligne["type_operation"] == "DEPENSE":
            depense = s.execute(text(
                "SELECT categorie_id, nature FROM depense WHERE operation_id = :id"
            ), {"id": operation_id}).mappings().first()
            if depense:
                cat = depot.categorie(depense["categorie_id"])
                categorie = {
                    "id": cat["id"], "nom": cat["nom"], "sens": cat["sens"],
                    "personnalisee": bool(cat["personnalisee"]), "active": bool(cat["active"]),
                } if cat else None
                nature = depense["nature"]

        mouvements_bruts = depot.mouvements(operation_id)
        mouvements = []
        for mouvement in mouvements_bruts:
            mouvements.append({
                "compte_id": mouvement["compte_id"],
                "montant": {"montant": ecrire_montant(mouvement["montant_mineur"],
                                                      devises[mouvement["devise_code"]].decimales),
                            "devise": mouvement["devise_code"]},
                "date_valeur": mouvement["date_valeur"],
            })
        paiements = s.execute(text(
            "SELECT id, depense_id, date_paiement, montant_mineur "
            "FROM paiement WHERE depense_id=:id ORDER BY id"
        ), {"id": operation_id}).mappings().all()
        allocations = s.execute(text(
            "SELECT a.paiement_id, a.source_id, a.montant_depense_mineur, "
            "a.montant_compte_mineur, a.devise_compte "
            "FROM allocation a JOIN paiement p ON p.id=a.paiement_id "
            "WHERE p.depense_id=:id ORDER BY a.id"
        ), {"id": operation_id}).mappings().all()
        operation = OperationSortie(
            id=ligne["id"], type_operation=ligne["type_operation"],
            date_operation=ligne["date_operation"], description=ligne["description"],
            montant={"montant": ecrire_montant(ligne["montant_mineur"], decimales), "devise": ligne["devise_code"]},
            statut=ligne["statut"], categorie=categorie,
            compte_id=mouvements_bruts[0]["compte_id"] if len(mouvements_bruts) == 1 else None,
            nature=nature, cree_le=ligne["cree_le"],
        )
        return OperationDetailSortie(
            operation=operation,
            mouvements=mouvements,
            paiements=[{
                "id": p["id"], "depense_id": p["depense_id"], "date_paiement": p["date_paiement"],
                "montant": {"montant": ecrire_montant(p["montant_mineur"], decimales), "devise": ligne["devise_code"]},
            } for p in paiements],
            allocations=[{
                "paiement_id": a["paiement_id"], "source_id": a["source_id"],
                "montant_depense": {
                    "montant": ecrire_montant(a["montant_depense_mineur"], decimales),
                    "devise": ligne["devise_code"],
                },
                "montant_compte": {
                    "montant": ecrire_montant(a["montant_compte_mineur"], devises[a["devise_compte"]].decimales),
                    "devise": a["devise_compte"],
                },
            } for a in allocations],
        )

    def revenu(self, entree: RevenuEntree) -> OperationDetailSortie:
        with self.db.ecriture() as s:
            self._compte(s, entree.compte_id)
            devise = self._devise_tenue(s, entree.compte_id, entree.devise)
            self._categorie(s, entree.categorie_id, "REVENU")
            montant = lire_montant(entree.montant, devise["decimales"])
            date = entree.date_operation or iso_utc(self.horloge())

            result = s.execute(text(
                "INSERT INTO operation (type_operation, date_operation, description, note, montant_mineur, devise_code) "
                "VALUES ('REVENU', :date, :description, :note, :montant, :devise)"
            ), {"date": date, "description": entree.description, "note": entree.note,
                "montant": montant, "devise": entree.devise})
            operation_id = int(result.lastrowid)
            s.execute(text(
                "INSERT INTO revenu (operation_id, categorie_id, nature, tiers_id) VALUES (:operation, :categorie, :nature, :tiers)"
            ), {"operation": operation_id, "categorie": entree.categorie_id,
                "nature": entree.nature, "tiers": entree.tiers_id})
            s.execute(text(
                "INSERT INTO mouvement_compte (operation_id, compte_id, montant_mineur, devise_code, date_valeur) "
                "VALUES (:operation, :compte, :montant, :devise, :date)"
            ), {"operation": operation_id, "compte": entree.compte_id,
                "montant": montant, "devise": entree.devise, "date": date})
            if entree.cree_source:
                s.execute(text(
                    "INSERT INTO source_financement "
                    "(compte_id, operation_origine_id, nature_source, montant_total_mineur, devise_code, description) "
                    "VALUES (:compte, :operation, 'REVENU', :montant, :devise, :description)"
                ), {"compte": entree.compte_id, "operation": operation_id, "montant": montant,
                    "devise": entree.devise, "description": entree.description})
            HistoriqueRepository(s).journaliser("AUTRE", "revenu", operation_id,
                                                nouvelle={"operation_id": operation_id, "montant_mineur": montant})
            return self._sortie(s, operation_id)

    def simuler_depense(self, entree: SimulationEntree) -> dict:
        with self.db.lecture() as s:
            self._compte(s, entree.compte_id)
            devise = self._devise_tenue(s, entree.compte_id, entree.devise)
            montant = lire_montant(entree.montant, devise["decimales"])
            actuel = SaisieRepository(s).solde(entree.compte_id, entree.devise)
            suffisant = actuel >= montant
            return {
                "suffisant": suffisant,
                "repartition": [{"compte_id": entree.compte_id, "devise": entree.devise,
                                 "montant": ecrire_montant(montant, devise["decimales"])}],
                "solde_apres": {"montant": ecrire_montant(actuel - montant, devise["decimales"]), "devise": entree.devise},
            }

    def _allocations_depense(self, s: Session, entree: DepenseEntree, montant: int,
                             solde: int, decimales: int) -> list[tuple[int, int]]:
        depot = SourceFinancementRepository(s)
        disponibles = depot.lister(entree.compte_id, entree.devise)
        if entree.sources is not None:
            if len({source.source_id for source in entree.sources}) != len(entree.sources):
                raise validation("Une source ne peut apparaître qu'une fois.", "sources")
            allocation_total = 0
            allocations = []
            par_id = {source.id: source for source in disponibles}
            for source in entree.sources:
                montant_source = lire_montant(source.montant, decimales, "sources.montant")
                financement = par_id.get(source.source_id)
                if financement is None:
                    raise validation("La source ne finance pas ce compte ou cette devise.", "sources")
                if financement.restant_mineur < montant_source:
                    raise validation("Le montant dépasse le restant disponible de la source.", "sources")
                allocation_total += montant_source
                allocations.append((source.source_id, montant_source))
            if allocation_total != montant:
                raise validation("La somme des sources doit égaler le montant de la dépense.", "sources")
            return allocations

        allocations = []
        restant_a_financer = montant
        capacite_enregistree = 0
        for source in disponibles:
            capacite_enregistree += source.restant_mineur
            affecte = min(restant_a_financer, source.restant_mineur)
            if affecte:
                allocations.append((source.id, affecte))
                restant_a_financer -= affecte
            if restant_a_financer == 0:
                break

        if restant_a_financer:
            montant_non_attribue = max(0, solde - capacite_enregistree)
            if montant_non_attribue:
                source_id = depot.creer(entree.compte_id, None, "AUTRE", montant_non_attribue,
                                        entree.devise, "Solde disponible")
                affecte = min(restant_a_financer, montant_non_attribue)
                allocations.append((source_id, affecte))
                restant_a_financer -= affecte
        if restant_a_financer:
            raise validation("Les sources enregistrées ne couvrent pas cette dépense.", "sources")
        return allocations

    def depense(self, entree: DepenseEntree) -> OperationDetailSortie:
        with self.db.ecriture() as s:
            self._compte(s, entree.compte_id)
            devise_op = DeviseRepository(s).toutes().get(entree.devise)
            if devise_op is None or not devise_op.active:
                raise validation("Devise inconnue ou inactive.", "devise")
            montant_op = lire_montant(entree.montant, devise_op.decimales)
            self._categorie(s, entree.categorie_id, "DEPENSE")

            comptes = DeviseRepository(s).toutes()
            devises_tenues = [
                d for d in s.execute(text(
                    "SELECT devise_code FROM compte_devise WHERE compte_id = :compte"
                ), {"compte": entree.compte_id}).scalars()
            ]
            if entree.devise not in devises_tenues:
                if entree.devise not in ("USD", "CDF") or not s.execute(text(
                    "SELECT 1 FROM compte_devise WHERE compte_id = :compte"
                ), {"compte": entree.compte_id}).first():
                    raise ErreurMetier("DEVISE_NON_TENUE", "Le compte ne tient pas cette devise.", {"champ": "devise"})

            date = entree.date_operation or iso_utc(self.horloge())
            solde = SaisieRepository(s).solde(entree.compte_id, entree.devise)
            if solde < montant_op:
                s.execute(text(
                    "INSERT INTO action_refusee (type_operation, compte_id, montant_mineur, devise_code, motif_refus) "
                    "VALUES ('DEPENSE', :compte, :montant, :devise, 'FONDS_INSUFFISANTS')"
                ), {"compte": entree.compte_id, "montant": montant_op, "devise": entree.devise})
                s.commit()
                raise ErreurMetier("FONDS_INSUFFISANTS", "Fonds insuffisants pour cette dépense.",
                                   {"compte_id": entree.compte_id, "devise": entree.devise,
                                    "disponible": ecrire_montant(solde, devise_op.decimales),
                                    "demande": ecrire_montant(montant_op, devise_op.decimales)})
            allocations = self._allocations_depense(s, entree, montant_op, solde, devise_op.decimales)

            result = s.execute(text(
                "INSERT INTO operation (type_operation, date_operation, description, note, montant_mineur, devise_code) "
                "VALUES ('DEPENSE', :date, :description, :note, :montant, :devise)"
            ), {"date": date, "description": entree.description, "note": entree.note,
                "montant": montant_op, "devise": entree.devise})
            operation_id = int(result.lastrowid)
            s.execute(text(
                "INSERT INTO depense (operation_id, categorie_id, nature, prevision_id) "
                "VALUES (:operation, :categorie, :nature, :prevision)"
            ), {"operation": operation_id, "categorie": entree.categorie_id,
                "nature": entree.nature, "prevision": entree.prevision_id})

            # Pour une dépense libellée dans une devise tenue ou convertible, le mouvement du compte
            # est calculé dans la devise de dépense si elle correspond à la tenue du compte.
            if entree.devise not in devises_tenues:
                raise ErreurMetier("DEVISE_NON_TENUE", "Le compte ne tient pas cette devise.", {"champ": "devise"})

            s.execute(text(
                "INSERT INTO mouvement_compte (operation_id, compte_id, montant_mineur, devise_code, date_valeur) "
                "VALUES (:operation, :compte, :montant, :devise, :date)"
            ), {"operation": operation_id, "compte": entree.compte_id,
                "montant": -montant_op, "devise": entree.devise, "date": date})
            paiement = s.execute(text(
                "INSERT INTO paiement (depense_id, date_paiement, montant_mineur) "
                "VALUES (:depense, :date, :montant)"
            ), {"depense": operation_id, "date": date, "montant": montant_op}).lastrowid
            for source_id, montant_source in allocations:
                s.execute(text(
                    "INSERT INTO allocation "
                    "(paiement_id, source_id, montant_depense_mineur, montant_compte_mineur, devise_compte) "
                    "VALUES (:paiement, :source, :montant, :montant, :devise)"
                ), {"paiement": paiement, "source": source_id, "montant": montant_source, "devise": entree.devise})
            HistoriqueRepository(s).journaliser("AUTRE", "depense", operation_id,
                                                nouvelle={"operation_id": operation_id, "montant_mineur": montant_op})
            return self._sortie(s, operation_id)

    def transfert(self, entree: TransfertEntree) -> OperationDetailSortie:
        with self.db.ecriture() as s:
            return self.transfert_dans_session(s, entree)

    def transfert_dans_session(
        self, s: Session, entree: TransfertEntree,
        objectif_epargne: tuple[int, str] | None = None,
    ) -> OperationDetailSortie:
        self._compte(s, entree.compte_source_id)
        self._compte(s, entree.compte_destination_id)
        if entree.compte_source_id == entree.compte_destination_id:
            raise validation("Le compte source et le compte destination doivent être différents.", "compte_destination_id")

        objectifs = EpargneRepository(s)
        objectif_source = objectifs.objectif_associe(entree.compte_source_id)
        objectif_destination = objectifs.objectif_associe(entree.compte_destination_id)
        if objectif_source is not None and objectif_destination is not None:
            raise ErreurMetier("ETAT_INVALIDE", "Un transfert ne peut relier deux objectifs d’épargne.")
        if objectif_epargne is None:
            if objectif_source is not None:
                objectif_lie, sens_epargne = objectif_source, "RETRAIT"
            elif objectif_destination is not None and objectif_destination["statut"] != "ABANDONNE":
                objectif_lie, sens_epargne = objectif_destination, "CONTRIBUTION"
            else:
                objectif_lie, sens_epargne = None, None
        else:
            objectif_id, sens_epargne = objectif_epargne
            objectif_lie = objectifs.lire(objectif_id)
            if objectif_lie is None:
                raise non_trouve("Objectif d’épargne", objectif_id)
            if sens_epargne not in ("CONTRIBUTION", "RETRAIT"):
                raise validation("Sens d’opération d’épargne invalide.", "objectif_id")
            if objectif_lie["statut"] == "ABANDONNE" and sens_epargne != "RETRAIT":
                raise ErreurMetier("ETAT_INVALIDE", "Un objectif abandonné ne peut plus recevoir de contribution.")
            compte_attendu = (
                entree.compte_destination_id if sens_epargne == "CONTRIBUTION"
                else entree.compte_source_id
            )
            if objectif_lie["compte_epargne_id"] != compte_attendu:
                raise validation("Le transfert ne correspond pas au sens de l’opération d’épargne.", "objectif_id")

        source_devise = self._devise_tenue(s, entree.compte_source_id, entree.devise_source)
        destination_devise = self._devise_tenue(s, entree.compte_destination_id, entree.devise_destination)
        if entree.devise_source == entree.devise_destination and source_devise["decimales"] != destination_devise["decimales"]:
            raise validation("Décimales incohérentes pour la même devise.", "devise_destination")
        montant_source = lire_montant(entree.montant, source_devise["decimales"])
        solde = SaisieRepository(s).solde(entree.compte_source_id, entree.devise_source)
        if solde < montant_source:
            raise ErreurMetier("FONDS_INSUFFISANTS", "Fonds insuffisants pour ce transfert.",
                               {"disponible": ecrire_montant(solde, source_devise["decimales"]),
                                "demande": ecrire_montant(montant_source, source_devise["decimales"])})

        montant_destination = montant_source
        taux_id = None
        if entree.devise_source != entree.devise_destination:
            ponctuel = lire_taux(entree.taux) if entree.taux else None
            conversion = convertir_montant(
                s, montant_source, entree.devise_source, entree.devise_destination, ponctuel
            )
            montant_destination = conversion.montant_cible_mineur
            taux_id = None if conversion.taux is None else conversion.taux.id

        date = entree.date_operation or iso_utc(self.horloge())
        result = s.execute(text(
            "INSERT INTO operation (type_operation, date_operation, description, montant_mineur, devise_code) "
            "VALUES ('TRANSFERT', :date, :description, :montant, :devise)"
        ), {"date": date, "description": entree.description,
            "montant": montant_source, "devise": entree.devise_source})
        operation_id = int(result.lastrowid)
        s.execute(text(
            "INSERT INTO transfert "
            "(operation_id, compte_source_id, devise_source_code, compte_destination_id, devise_destination_code) "
            "VALUES (:operation, :source, :devise_source, :destination, :devise_destination)"
        ), {"operation": operation_id, "source": entree.compte_source_id,
            "devise_source": entree.devise_source,
            "destination": entree.compte_destination_id,
            "devise_destination": entree.devise_destination})
        s.execute(text(
            "INSERT INTO mouvement_compte (operation_id, compte_id, montant_mineur, devise_code, date_valeur) "
            "VALUES (:operation, :compte, :montant, :devise, :date)"
        ), {"operation": operation_id, "compte": entree.compte_source_id,
            "montant": -montant_source, "devise": entree.devise_source, "date": date})
        s.execute(text(
            "INSERT INTO mouvement_compte (operation_id, compte_id, montant_mineur, devise_code, date_valeur) "
            "VALUES (:operation, :compte, :montant, :devise, :date)"
        ), {"operation": operation_id, "compte": entree.compte_destination_id,
            "montant": montant_destination, "devise": entree.devise_destination, "date": date})
        SourceFinancementRepository(s).creer(
            entree.compte_destination_id, operation_id, "AUTRE", montant_destination,
            entree.devise_destination, "Transfert reçu",
        )
        if entree.devise_source != entree.devise_destination:
            ponctuel_x = lire_taux(entree.taux) if entree.taux else None
            taux_x = ponctuel_x
            if taux_x is None:
                from app.repositories.taux import TauxRepository
                courant = TauxRepository(s).courant(entree.devise_source, entree.devise_destination)
                if courant is None:
                    courant = TauxRepository(s).courant(entree.devise_destination, entree.devise_source)
                taux_x = courant.taux_x10000 if courant else None
            if taux_x is None:
                raise ErreurMetier("TAUX_NON_INITIALISE", "Aucun taux USD/CDF n'est encore fixé : fixez-le avant toute conversion.")
            s.execute(text(
                "INSERT INTO conversion "
                "(operation_id, devise_source, montant_source_mineur, devise_cible, montant_cible_mineur, "
                "devise_base_taux, taux_x10000, origine_taux, taux_change_id) "
                "VALUES (:operation, :source, :montant_source, :cible, :montant_cible, "
                ":base, :taux, :origine, :taux_id)"
            ), {"operation": operation_id, "source": entree.devise_source,
                "montant_source": montant_source, "cible": entree.devise_destination,
                "montant_cible": montant_destination, "taux": taux_x,
                "base": "USD" if entree.devise_source == "USD" else "CDF",
                "origine": "SAISI" if ponctuel_x else "COURANT", "taux_id": taux_id})
        if objectif_lie is not None and sens_epargne is not None:
            s.execute(text(
                "INSERT INTO operation_epargne (operation_id, objectif_id, sens) "
                "VALUES (:operation, :objectif, :sens)"
            ), {"operation": operation_id, "objectif": objectif_lie["id"], "sens": sens_epargne})
            objectifs.recalculer_statut_compte(int(objectif_lie["compte_epargne_id"]))
        HistoriqueRepository(s).journaliser("AUTRE", "transfert", operation_id,
                                            nouvelle={"operation_id": operation_id,
                                                      "montant_mineur": montant_source})
        return self._sortie(s, operation_id)
