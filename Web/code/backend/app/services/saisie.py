"""Saisie des revenus, dépenses et transferts (OPE-01 à OPE-04)."""
from __future__ import annotations

import re
import unicodedata
from collections.abc import Callable
from datetime import datetime

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import BaseDonnees
from app.core.errors import ErreurMetier, non_trouve, validation
from app.core.money import ecrire_montant, ecrire_taux, lire_montant, lire_taux
from app.repositories.parametres import DeviseRepository, ParametreRepository
from app.repositories.historique import HistoriqueRepository
from app.repositories.saisie import SaisieRepository
from app.repositories.sources import SourceFinancementRepository
from app.repositories.epargne import EpargneRepository
from app.services.taux import convertir_montant
from app.services.reglements import appliquer_reglement, verifier_ligable
from app.schemas.saisie import (
    DepenseEntree, OperationDetailSortie, OperationSortie, RevenuEntree,
    SimulationEntree, TransfertEntree,
)
from app.utils.temps import ecart_jours_sql, iso_utc


def _normaliser_description(texte: str | None) -> str:
    if not texte:
        return ""
    sans_accents = unicodedata.normalize("NFKD", texte)
    sans_accents = "".join(c for c in sans_accents if not unicodedata.combining(c))
    nettoye = re.sub(r"[^\w\s]", " ", sans_accents.lower(), flags=re.UNICODE)
    return " ".join(nettoye.split())


def descriptions_similaires(a: str | None, b: str | None) -> bool:
    """Similarité de description (EF-TR-036, §12.3) : égalité ou inclusion,
    après normalisation casse/accents/ponctuation."""
    na, nb = _normaliser_description(a), _normaliser_description(b)
    if not na or not nb:
        return False
    return na == nb or na in nb or nb in na


def detail_conversion(s: Session, conversion_id: int | None) -> dict | None:
    if conversion_id is None:
        return None
    ligne = s.execute(text(
        "SELECT devise_source, montant_source_mineur, devise_cible, montant_cible_mineur, "
        "taux_x10000, origine_taux, taux_change_id FROM conversion WHERE id = :id"
    ), {"id": conversion_id}).mappings().first()
    if ligne is None:
        return None
    devises = DeviseRepository(s).toutes()
    return {
        "source": {"montant": ecrire_montant(int(ligne["montant_source_mineur"]),
                                             devises[ligne["devise_source"]].decimales),
                   "devise": ligne["devise_source"]},
        "cible": {"montant": ecrire_montant(int(ligne["montant_cible_mineur"]),
                                            devises[ligne["devise_cible"]].decimales),
                  "devise": ligne["devise_cible"]},
        "taux": ecrire_taux(int(ligne["taux_x10000"])),
        "origine_taux": "PONCTUEL" if ligne["origine_taux"] == "SAISI" else "COURANT",
        "taux_change_id": ligne["taux_change_id"],
    }


def detail_paiements(s: Session, depense_id: int, devise_depense: str):
    """Paiements enrichis (OPE-05/06) : part imputée, montant payé, conversion,
    allocations ; plus le total imputé en devise de la dépense."""
    devises = DeviseRepository(s).toutes()
    decimales_depense = devises[devise_depense].decimales
    lignes_paiement = s.execute(text(
        "SELECT id, depense_id, date_paiement, montant_mineur "
        "FROM paiement WHERE depense_id=:id ORDER BY id"
    ), {"id": depense_id}).mappings().all()
    lignes_allocation = s.execute(text(
        "SELECT a.id, a.paiement_id, a.source_id, a.montant_depense_mineur, "
        "a.montant_compte_mineur, a.devise_compte, a.conversion_id "
        "FROM allocation a JOIN paiement p ON p.id=a.paiement_id "
        "WHERE p.depense_id=:id ORDER BY a.id"
    ), {"id": depense_id}).mappings().all()
    par_paiement: dict[int, list] = {}
    allocations_all = []
    for a in lignes_allocation:
        entree = {
            "id": int(a["id"]), "paiement_id": int(a["paiement_id"]),
            "source_id": int(a["source_id"]),
            "montant_depense": {
                "montant": ecrire_montant(int(a["montant_depense_mineur"]), decimales_depense),
                "devise": devise_depense,
            },
            "montant_compte": {
                "montant": ecrire_montant(int(a["montant_compte_mineur"]),
                                          devises[a["devise_compte"]].decimales),
                "devise": a["devise_compte"],
            },
        }
        allocations_all.append(entree)
        par_paiement.setdefault(int(a["paiement_id"]), []).append((a, entree))
    paiements = []
    total_impute = 0
    for p in lignes_paiement:
        total_impute += int(p["montant_mineur"])
        couples = par_paiement.get(int(p["id"]), [])
        montant_paye = None
        conversion = None
        if couples:
            devise_compte = couples[0][0]["devise_compte"]
            somme_compte = sum(int(a["montant_compte_mineur"]) for a, _ in couples
                               if a["devise_compte"] == devise_compte)
            montant_paye = {
                "montant": ecrire_montant(somme_compte, devises[devise_compte].decimales),
                "devise": devise_compte,
            }
            for a, _ in couples:
                if a["conversion_id"] is not None:
                    conversion = detail_conversion(s, int(a["conversion_id"]))
                    break
        paiements.append({
            "id": int(p["id"]), "depense_id": int(p["depense_id"]),
            "date_paiement": p["date_paiement"],
            "montant": {"montant": ecrire_montant(int(p["montant_mineur"]), decimales_depense),
                        "devise": devise_depense},
            "montant_paye": montant_paye,
            "conversion": conversion,
            "allocations": [entree for _, entree in couples],
        })
    return paiements, allocations_all, total_impute


def detail_remboursements(s: Session, depense_id: int, devise_depense: str) -> list[dict]:
    """Remboursements actifs liés à une dépense (OPE-07) : montant reçu dans sa
    devise, montant appliqué dans la devise de la dépense."""
    devises = DeviseRepository(s).toutes()
    decimales_depense = devises[devise_depense].decimales
    lignes = s.execute(text(
        "SELECT ro.id AS operation_id, ro.date_operation, ro.montant_mineur, ro.devise_code, "
        "COALESCE(rd.montant_applique_mineur, ro.montant_mineur) AS applique, rd.conversion_id "
        "FROM remboursement_depense rd JOIN operation ro ON ro.id = rd.operation_id "
        "WHERE rd.depense_id = :id AND ro.statut = 'ACTIVE' ORDER BY ro.id"
    ), {"id": depense_id}).mappings().all()
    resultat = []
    for ligne in lignes:
        resultat.append({
            "operation_id": int(ligne["operation_id"]),
            "date_operation": ligne["date_operation"],
            "montant": {"montant": ecrire_montant(int(ligne["montant_mineur"]),
                                                 devises[ligne["devise_code"]].decimales),
                        "devise": ligne["devise_code"]},
            "montant_applique": {"montant": ecrire_montant(int(ligne["applique"]), decimales_depense),
                                 "devise": devise_depense},
            "conversion": detail_conversion(s, ligne["conversion_id"]),
        })
    return resultat


def detail_liens(s: Session, operation_id: int) -> list[dict]:
    lignes = s.execute(text(
        "SELECT operation_origine_id, operation_liee_id, type_lien, cree_le "
        "FROM lien_operation WHERE operation_origine_id = :id OR operation_liee_id = :id "
        "ORDER BY id"
    ), {"id": operation_id}).mappings().all()
    return [dict(ligne) for ligne in lignes]


class ServiceSaisie:
    def __init__(self, db: BaseDonnees, horloge: Callable[[], datetime]) -> None:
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
        paiements, allocations, total_impute = detail_paiements(s, operation_id, ligne["devise_code"])
        remboursements = []
        restant_a_payer = None
        depense_nette = None
        if ligne["type_operation"] == "DEPENSE":
            remboursements = detail_remboursements(s, operation_id, ligne["devise_code"])
            restant_a_payer = {
                "montant": ecrire_montant(max(0, int(ligne["montant_mineur"]) - total_impute), decimales),
                "devise": ligne["devise_code"],
            }
            ligne_nette = s.execute(text(
                "SELECT net_mineur FROM v_depense_nette WHERE depense_id = :id"
            ), {"id": operation_id}).first()
            depense_nette = {
                "montant": ecrire_montant(
                    int(ligne["montant_mineur"]) if ligne_nette is None else int(ligne_nette[0]), decimales),
                "devise": ligne["devise_code"],
            }
        operation = OperationSortie(
            id=ligne["id"], type_operation=ligne["type_operation"],
            date_operation=ligne["date_operation"], description=ligne["description"],
            montant={"montant": ecrire_montant(ligne["montant_mineur"], decimales), "devise": ligne["devise_code"]},
            statut=ligne["statut"], categorie=categorie,
            compte_id=int(mouvements_bruts[0]["compte_id"]) if mouvements_bruts else None,
            nature=nature, cree_le=ligne["cree_le"],
        )
        return OperationDetailSortie(
            operation=operation,
            mouvements=mouvements,
            paiements=paiements,
            allocations=allocations,
            liens=detail_liens(s, operation_id),
            restant_a_payer=restant_a_payer,
            depense_nette=depense_nette,
            remboursements=remboursements,
        )

    def revenu(self, entree: RevenuEntree) -> OperationDetailSortie:
        with self.db.ecriture() as s:
            self._compte(s, entree.compte_id)
            devise = self._devise_tenue(s, entree.compte_id, entree.devise)
            self._categorie(s, entree.categorie_id, "REVENU")
            montant = lire_montant(entree.montant, devise["decimales"])
            date = entree.date_operation or iso_utc(self.horloge())
            if not entree.confirmer_doublon:
                similaire = self._doublon_potentiel(s, "REVENU", entree.compte_id, entree.devise,
                                                    montant, date, entree.description)
                if similaire is not None:
                    raise ErreurMetier("DOUBLON_POTENTIEL",
                                       "Une opération similaire existe déjà sur ce compte.", similaire)

            result = s.execute(text(
                "INSERT INTO operation (type_operation, date_operation, description, note, montant_mineur, devise_code) "
                "VALUES ('REVENU', :date, :description, :note, :montant, :devise) RETURNING id"
            ), {"date": date, "description": entree.description, "note": entree.note,
                "montant": montant, "devise": entree.devise})
            operation_id = int(result.scalar_one())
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

    def _tolerance_doublon(self, s: Session) -> int:
        parametre = ParametreRepository(s).lire("tolerance_doublon_jours")
        try:
            tolerance = int(parametre.valeur) if parametre else 1
        except (TypeError, ValueError):
            tolerance = 1
        return max(0, min(30, tolerance))

    def _doublon_potentiel(self, s: Session, type_operation: str, compte_id: int, devise_code: str,
                           montant_mineur: int, date_operation: str, description: str | None,
                           prevision_id: int | None = None) -> dict | None:
        """Première opération active ressemblante (critères §12.3), pour le
        signalement à la saisie (409 DOUBLON_POTENTIEL, OPE-01/OPE-02)."""
        ecart = ecart_jours_sql(s, "o.date_operation", ":date")
        ligne = s.execute(text(
            "SELECT o.id, o.description FROM operation o "
            "JOIN mouvement_compte m ON m.operation_id = o.id AND m.compte_id = :compte "
            "WHERE o.statut = 'ACTIVE' AND o.type_operation = :type "
            "AND o.devise_code = :devise AND o.montant_mineur = :montant "
            f"AND {ecart} <= :tolerance "
            "AND NOT EXISTS ("
            "  SELECT 1 FROM depense d WHERE d.operation_id = o.id "
            "  AND d.prevision_id IS NOT NULL "
            "  AND d.prevision_id <> :prevision) "
            "ORDER BY o.id LIMIT 1"
        ), {"compte": compte_id, "type": type_operation, "devise": devise_code,
            "montant": montant_mineur, "date": date_operation,
            "tolerance": self._tolerance_doublon(s), "prevision": prevision_id}).mappings().first()
        if ligne is None:
            return None
        return {
            "operation_existante": int(ligne["id"]),
            "description_similaire": descriptions_similaires(description, ligne["description"]),
        }

    def _allocations_auto(self, s: Session, compte_id: int, devise: str, montant: int,
                          solde_reference: int) -> list[tuple[int, int]]:
        """Affectation automatique des sources (compte, devise) pour un montant
        décaissé dans cette devise ; crée une source « Solde disponible » pour
        la part non couverte par les sources enregistrées."""
        depot = SourceFinancementRepository(s)
        disponibles = depot.lister(compte_id, devise)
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
            montant_non_attribue = max(0, solde_reference - capacite_enregistree)
            if montant_non_attribue:
                source_id = depot.creer(compte_id, None, "AUTRE", montant_non_attribue,
                                        devise, "Solde disponible")
                affecte = min(restant_a_financer, montant_non_attribue)
                allocations.append((source_id, affecte))
                restant_a_financer -= affecte
        if restant_a_financer:
            raise validation("Les sources enregistrées ne couvrent pas ce paiement.", "sources")
        return allocations

    def _plan_allocations(self, s: Session, compte_id: int, devise_paiement: str, montant_paye: int,
                          sources_spec, solde_reference: int) -> list[tuple[int, int]]:
        """Répartition d'un paiement entre sources du compte, dans la devise du
        paiement : explicite (somme = montant payé) ou automatique."""
        if sources_spec is None:
            return self._allocations_auto(s, compte_id, devise_paiement, montant_paye, solde_reference)
        if len({source.source_id for source in sources_spec}) != len(sources_spec):
            raise validation("Une source ne peut apparaître qu'une fois.", "sources")
        decimales = DeviseRepository(s).toutes()[devise_paiement].decimales
        par_id = {source.id: source for source in SourceFinancementRepository(s).lister(compte_id, devise_paiement)}
        allocation_total = 0
        allocations = []
        for source in sources_spec:
            montant_source = lire_montant(source.montant, decimales, "sources.montant")
            financement = par_id.get(source.source_id)
            if financement is None:
                raise validation("La source ne finance pas ce compte ou cette devise.", "sources")
            if financement.restant_mineur < montant_source:
                raise validation("Le montant dépasse le restant disponible de la source.", "sources")
            allocation_total += montant_source
            allocations.append((source.source_id, montant_source))
        if allocation_total != montant_paye:
            raise validation("La somme des sources doit égaler le montant payé.", "sources")
        return allocations

    def _creer_paiement(self, s: Session, depense_id: int, compte_id: int, devise_depense: str,
                        montant_depense: int, devise_paiement: str, montant_paye: int,
                        taux_texte: str | None, date_paiement: str, sources_spec,
                        solde_reference: int, impute_max: int, mouvements: bool = True) -> tuple[int, int]:
        """Crée un paiement : allocations (avec conversion vers la devise de la
        dépense si besoin), puis un mouvement de compte par allocation sauf si
        mouvements=False (qualification, le mouvement existe déjà).

        La part imputée (devise de la dépense) ne doit pas dépasser
        impute_max (CI-06) ; retourne (paiement_id, part imputée)."""
        devises = DeviseRepository(s).toutes()
        plan = self._plan_allocations(s, compte_id, devise_paiement, montant_paye,
                                      sources_spec, solde_reference)
        ponctuel = lire_taux(taux_texte) if taux_texte else None
        preparees = []
        total_impute = 0
        for source_id, montant_compte in plan:
            if devise_paiement != devise_depense:
                conversion = convertir_montant(s, montant_compte, devise_paiement, devise_depense, ponctuel)
                part = conversion.montant_cible_mineur
                conversion_id = int(s.execute(text(
                    "INSERT INTO conversion "
                    "(operation_id, devise_source, montant_source_mineur, devise_cible, "
                    "montant_cible_mineur, devise_base_taux, taux_x10000, origine_taux, taux_change_id) "
                    "VALUES (:operation, :source, :montant_source, :cible, :montant_cible, "
                    ":base, :taux, :origine, :taux_id) RETURNING id"
                ), {"operation": depense_id, "source": devise_paiement,
                    "montant_source": montant_compte, "cible": devise_depense,
                    "montant_cible": part,
                    "base": "USD",
                    "taux": conversion.taux_x10000,
                    "origine": "SAISI" if ponctuel is not None else "COURANT",
                    "taux_id": None if conversion.taux is None else conversion.taux.id}).scalar_one())
            else:
                part = montant_compte
                conversion_id = None
            total_impute += part
            preparees.append((source_id, montant_compte, part, conversion_id))
        if total_impute > impute_max:
            decimales_depense = devises[devise_depense].decimales
            raise ErreurMetier("EXCEDENT_PAIEMENT",
                               "Ce paiement dépasse le montant restant de la dépense.",
                               {"montant_depense": {"montant": ecrire_montant(montant_depense, decimales_depense),
                                                    "devise": devise_depense},
                                "demande": {"montant": ecrire_montant(total_impute, decimales_depense),
                                            "devise": devise_depense},
                                "restant": {"montant": ecrire_montant(max(0, impute_max), decimales_depense),
                                            "devise": devise_depense}})
        paiement_id = int(s.execute(text(
            "INSERT INTO paiement (depense_id, date_paiement, montant_mineur) "
            "VALUES (:depense, :date, :montant) RETURNING id"
        ), {"depense": depense_id, "date": date_paiement, "montant": total_impute}).scalar_one())
        for source_id, montant_compte, part, conversion_id in preparees:
            allocation_id = int(s.execute(text(
                "INSERT INTO allocation "
                "(paiement_id, source_id, montant_depense_mineur, montant_compte_mineur, devise_compte, conversion_id) "
                "VALUES (:paiement, :source, :montant_depense, :montant_compte, :devise, :conversion) RETURNING id"
            ), {"paiement": paiement_id, "source": source_id, "montant_depense": part,
                "montant_compte": montant_compte, "devise": devise_paiement,
                "conversion": conversion_id}).scalar_one())
            if mouvements:
                s.execute(text(
                    "INSERT INTO mouvement_compte "
                    "(operation_id, compte_id, montant_mineur, devise_code, date_valeur, allocation_id) "
                    "VALUES (:operation, :compte, :montant, :devise, :date, :allocation)"
                ), {"operation": depense_id, "compte": compte_id, "montant": -montant_compte,
                    "devise": devise_paiement, "date": date_paiement, "allocation": allocation_id})
        return paiement_id, total_impute

    def depense(self, entree: DepenseEntree) -> OperationDetailSortie:
        with self.db.ecriture() as s:
            return self._sortie(s, self.depense_dans_session(s, entree))

    def depense_dans_session(self, s: Session, entree: DepenseEntree) -> int:
        """Crée la dépense (et son paiement initial) dans la transaction ouverte ;
        retourne l'identifiant de l'opération. Préfixe « dans_session » comme
        `transfert_dans_session` : permet à PRV-09 de rattacher la réalisation
        d'une prévision à la même transaction."""
        self._compte(s, entree.compte_id)
        devise_op = DeviseRepository(s).toutes().get(entree.devise)
        if devise_op is None or not devise_op.active:
            raise validation("Devise inconnue ou inactive.", "devise")
        montant_op = lire_montant(entree.montant, devise_op.decimales)
        self._categorie(s, entree.categorie_id, "DEPENSE")
        if entree.prevision_id is not None:
            verifier_ligable(s, entree.prevision_id)

        # Paiement initial : réglé à la création (partiel ou total), dans sa
        # devise ; le solde n'est débité que de ce montant réellement payé.
        initial = entree.paiement_initial
        devise_paiement = (initial.devise if initial and initial.devise else entree.devise)
        infos_paiement = self._devise_tenue(s, entree.compte_id, devise_paiement)
        montant_paye = (lire_montant(initial.montant, infos_paiement["decimales"])
                        if initial else montant_op)
        taux_texte = (initial.taux if initial and initial.taux else entree.taux)

        date = entree.date_operation or iso_utc(self.horloge())
        date_paiement = (initial.date_paiement if initial and initial.date_paiement else date)
        if not entree.confirmer_doublon:
            similaire = self._doublon_potentiel(s, "DEPENSE", entree.compte_id, entree.devise,
                                                montant_op, date, entree.description,
                                                entree.prevision_id)
            if similaire is not None:
                raise ErreurMetier("DOUBLON_POTENTIEL",
                                   "Une opération similaire existe déjà sur ce compte.", similaire)

        solde = SaisieRepository(s).solde(entree.compte_id, devise_paiement)
        if solde < montant_paye:
            s.execute(text(
                "INSERT INTO action_refusee (type_operation, compte_id, montant_mineur, devise_code, motif_refus) "
                "VALUES ('DEPENSE', :compte, :montant, :devise, 'FONDS_INSUFFISANTS')"
            ), {"compte": entree.compte_id, "montant": montant_paye, "devise": devise_paiement})
            s.commit()
            raise ErreurMetier("FONDS_INSUFFISANTS", "Fonds insuffisants pour cette dépense.",
                               {"compte_id": entree.compte_id, "devise": devise_paiement,
                                "disponible": ecrire_montant(solde, infos_paiement["decimales"]),
                                "demande": ecrire_montant(montant_paye, infos_paiement["decimales"])})

        result = s.execute(text(
            "INSERT INTO operation (type_operation, date_operation, description, note, montant_mineur, devise_code) "
            "VALUES ('DEPENSE', :date, :description, :note, :montant, :devise) RETURNING id"
        ), {"date": date, "description": entree.description, "note": entree.note,
            "montant": montant_op, "devise": entree.devise})
        operation_id = int(result.scalar_one())
        s.execute(text(
            "INSERT INTO depense (operation_id, categorie_id, nature, prevision_id) "
            "VALUES (:operation, :categorie, :nature, :prevision)"
        ), {"operation": operation_id, "categorie": entree.categorie_id,
            "nature": entree.nature, "prevision": entree.prevision_id})

        paiement_id, impute = self._creer_paiement(
            s, operation_id, entree.compte_id, entree.devise, montant_op,
            devise_paiement, montant_paye, taux_texte, date_paiement,
            entree.sources, solde, montant_op, mouvements=True)
        if entree.prevision_id is not None:
            appliquer_reglement(
                s, prevision_id=entree.prevision_id, paiement_id=paiement_id,
                depense_id=operation_id, montant_impute=impute,
                devise_imputee=entree.devise, taux_texte=taux_texte)
        HistoriqueRepository(s).journaliser("AUTRE", "depense", operation_id,
                                            nouvelle={"operation_id": operation_id, "montant_mineur": montant_op})
        return operation_id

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
            "VALUES ('TRANSFERT', :date, :description, :montant, :devise) RETURNING id"
        ), {"date": date, "description": entree.description,
            "montant": montant_source, "devise": entree.devise_source})
        operation_id = int(result.scalar_one())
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
