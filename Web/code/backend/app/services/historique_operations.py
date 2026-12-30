"""Historique et corrections HIS-01 à HIS-08."""
from __future__ import annotations

from collections.abc import Callable
from datetime import date, datetime
import json

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core import periodes
from app.core.database import BaseDonnees
from app.core.errors import ErreurMetier, non_trouve, validation
from app.core.money import ecrire_montant, lire_montant
from app.core.pagination import decoder_curseur, encoder_curseur, page, verifier_limite
from app.repositories.parametres import DeviseRepository, ParametreRepository
from app.repositories.historique import HistoriqueRepository
from app.repositories.historique_operations import HistoriqueOperationsRepository
from app.repositories.sources import SourceFinancementRepository
from app.schemas.historique import (
    ActionRefuseeSortie, AnnulationEntree, Dependances, EvenementSortie,
    ListeActionsRefusees, ListeEvenements, ListeOperations,
    ModificationEntree, OperationDetail, OperationSortie, ReaffectationEntree,
)
from app.services.saisie import detail_liens, detail_paiements, detail_remboursements
from app.utils.temps import iso_utc


class ServiceHistoriqueOperations:
    def __init__(self, db: BaseDonnees, horloge: Callable[[], datetime]) -> None:
        self.db = db
        self.horloge = horloge

    def _sortie_operation(self, s: Session, ligne: dict) -> OperationSortie:
        devise = DeviseRepository(s).toutes()[ligne["devise_code"]]
        categorie = HistoriqueOperationsRepository(s).categorie(ligne["id"])
        nature = None
        compte_id = None
        mouvement = s.execute(text(
            "SELECT compte_id FROM mouvement_compte WHERE operation_id=:id ORDER BY id LIMIT 1"
        ), {"id": ligne["id"]}).first()
        if mouvement:
            compte_id = int(mouvement[0])
        r = s.execute(text(
            "SELECT nature FROM revenu WHERE operation_id=:id"
        ), {"id": ligne["id"]}).first()
        if r:
            nature = r[0]
        if nature is None:
            d = s.execute(text(
                "SELECT nature FROM depense WHERE operation_id=:id"
            ), {"id": ligne["id"]}).first()
            if d:
                nature = d[0]
        # La base stocke les opérations provisoires en `INCONNU` ; le contrat les expose en `A_QUALIFIER` (INC-23).
        type_api = "A_QUALIFIER" if ligne["type_operation"] == "INCONNU" else ligne["type_operation"]
        return OperationSortie(
            id=ligne["id"], type_operation=type_api, date_operation=ligne["date_operation"],
            description=ligne["description"],
            montant={"montant": ecrire_montant(ligne["montant_mineur"], devise.decimales),
                     "devise": ligne["devise_code"]},
            statut=ligne["statut"], categorie=categorie, compte_id=compte_id, nature=nature,
            cree_le=ligne["cree_le"], annule_le=ligne["annule_le"],
            motif_annulation=ligne["motif_annulation"],
        )

    def detail(self, operation_id: int) -> OperationDetail:
        with self.db.lecture() as s:
            return self._detail_session(s, operation_id)

    def _detail_session(self, s: Session, operation_id: int) -> OperationDetail:
        depot = HistoriqueOperationsRepository(s)
        ligne = depot.lire(operation_id)
        if ligne is None:
            raise non_trouve("Opération", operation_id)
        devise_map = DeviseRepository(s).toutes()
        mouvements = []
        for m in depot.mouvements(operation_id):
            decimales = devise_map[m["devise_code"]].decimales
            mouvements.append({
                "compte_id": m["compte_id"],
                "montant": {"montant": ecrire_montant(m["montant_mineur"], decimales),
                            "devise": m["devise_code"]},
                "date_valeur": m["date_valeur"],
            })
        paiements, allocations, total_impute = detail_paiements(s, operation_id, ligne["devise_code"])
        remboursements = []
        restant_a_payer = None
        depense_nette = None
        if ligne["type_operation"] == "DEPENSE":
            remboursements = detail_remboursements(s, operation_id, ligne["devise_code"])
            decimales = devise_map[ligne["devise_code"]].decimales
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
        return OperationDetail(
            operation=self._sortie_operation(s, ligne),
            mouvements=mouvements,
            paiements=paiements,
            allocations=allocations,
            liens=detail_liens(s, operation_id),
            restant_a_payer=restant_a_payer,
            depense_nette=depense_nette,
            remboursements=remboursements,
        )

    def lister(self, *, periode: str | None, debut: date | None, fin: date | None,
               compte_id: int | None, categorie_id: int | None, type_operation: str | None,
               statut: str | None, nature: str | None, montant_min: str | None,
               montant_max: str | None, devise: str | None, texte: str | None,
               tri: str | None, limite: int | None, curseur: str | None) -> ListeOperations:
        limite = verifier_limite(limite)
        tri = tri or "DATE_DESC"
        if tri not in ("DATE_DESC", "DATE_ASC", "MONTANT_DESC", "MONTANT_ASC"):
            raise validation("Tri inconnu.", "tri")
        if type_operation == "A_QUALIFIER":
            type_operation = "INCONNU"
        with self.db.lecture() as s:
            defauts = ParametreRepository(s).lire("periode_defaut")
            choisie = periodes.periode_choisie(periode, defauts.valeur if defauts else "MOIS_COURANT", debut, fin)
            premier, dernier = periodes.bornes(choisie, self.horloge().date(), debut, fin)
            min_mineur = None
            max_mineur = None
            if devise:
                d = DeviseRepository(s).toutes().get(devise)
                if d is None or not d.active:
                    raise validation("Devise inconnue ou inactive.", "devise")
                if montant_min:
                    min_mineur = lire_montant(montant_min, d.decimales, "montant_min")
                if montant_max:
                    max_mineur = lire_montant(montant_max, d.decimales, "montant_max")
            elif montant_min or montant_max:
                raise validation("La devise est requise pour filtrer les montants.", "devise")

            cleared = decoder_curseur(curseur, (int,))
            apres_id = None if cleared is None else cleared[0]
            filtre = {
                "debut": premier.isoformat(), "fin": dernier.isoformat(),
                "compte_id": compte_id, "categorie_id": categorie_id,
                "type_operation": type_operation, "statut": statut,
                "nature": nature, "montant_min": min_mineur,
                "montant_max": max_mineur, "devise": devise,
                "texte": texte, "tri": tri,
                "apres_id": apres_id, "apres_date": None,
            }
            lignes = HistoriqueOperationsRepository(s).lister(filtre, limite + 1)
            gardees, suivant = page(lignes, limite, lambda r: [r["id"]])
            return ListeOperations(
                elements=[self._sortie_operation(s, r) for r in gardees],
                curseur_suivant=suivant,
            )

    def dependances(self, operation_id: int) -> Dependances:
        with self.db.lecture() as s:
            ligne = HistoriqueOperationsRepository(s).lire(operation_id)
            if ligne is None:
                raise non_trouve("Opération", operation_id)
            if ligne["statut"] == "ANNULEE":
                raise ErreurMetier("OPERATION_ANNULEE", "Cette opération est déjà annulée.")
            effets = ["Le mouvement de compte sera supprimé de tous les soldes."]
            if ligne["type_operation"] == "DEPENSE":
                effets.append("La dépense et ses paiements resteront visibles comme annulés.")
            return Dependances(operation_id=operation_id, annulable=True, effets=effets)

    def modifier(self, operation_id: int, entree: ModificationEntree) -> OperationDetail:
        motif = entree.motif_modification.strip()
        if not motif:
            raise ErreurMetier("MOTIF_REQUIS", "Indiquez le motif de modification.", {"champ": "motif_modification"})
        with self.db.ecriture() as s:
            depot = HistoriqueOperationsRepository(s)
            ligne = depot.lire(operation_id)
            if ligne is None:
                raise non_trouve("Opération", operation_id)
            if ligne["statut"] == "ANNULEE":
                raise ErreurMetier("OPERATION_ANNULEE", "Une opération annulée ne peut plus être modifiée.")

            ancienne = dict(ligne)
            if entree.date_operation:
                s.execute(text("UPDATE operation SET date_operation=:date, motif_modification=:motif "
                               "WHERE id=:id"), {"date": entree.date_operation, "motif": motif, "id": operation_id})
            if entree.description is not None:
                s.execute(text("UPDATE operation SET description=:description, motif_modification=:motif "
                               "WHERE id=:id"), {"description": entree.description, "motif": motif, "id": operation_id})
            if entree.note is not None:
                s.execute(text("UPDATE operation SET note=:note, motif_modification=:motif "
                               "WHERE id=:id"), {"note": entree.note, "motif": motif, "id": operation_id})
            if entree.montant:
                devise = DeviseRepository(s).toutes()[ligne["devise_code"]]
                montant = lire_montant(entree.montant, devise.decimales)
                mouvements_op = depot.mouvements(operation_id)
                if ligne["type_operation"] == "DEPENSE" and len(mouvements_op) > 1:
                    # Plusieurs paiements : les mouvements sont mis à l'échelle
                    # proportionnellement (même devise) au lieu d'être écrasés.
                    if len({m["devise_code"] for m in mouvements_op}) > 1:
                        raise validation(
                            "La modification du montant d'une dépense réglée en plusieurs devises "
                            "n'est pas prise en charge.", "montant")
                    total_abs = sum(abs(int(m["montant_mineur"])) for m in mouvements_op)
                    if total_abs <= 0:
                        raise validation("Montant actuel incohérent.", "montant")
                    cumules = 0
                    for position, mouvement in enumerate(mouvements_op):
                        if position < len(mouvements_op) - 1:
                            nouveau_abs = (2 * abs(int(mouvement["montant_mineur"])) * montant + total_abs) // (2 * total_abs)
                        else:
                            nouveau_abs = montant - cumules
                        if nouveau_abs <= 0:
                            raise validation("Le nouveau montant est trop faible pour cette répartition.", "montant")
                        cumules += nouveau_abs
                        signe = 1 if int(mouvement["montant_mineur"]) >= 0 else -1
                        s.execute(text(
                            "UPDATE mouvement_compte SET montant_mineur = :montant WHERE id = :id"
                        ), {"montant": signe * nouveau_abs, "id": int(mouvement["id"])})
                elif ligne["type_operation"] == "DEPENSE" and mouvements_op:
                    s.execute(text(
                        "UPDATE mouvement_compte SET montant_mineur = :montant WHERE operation_id = :id"
                    ), {"montant": -montant, "id": operation_id})
                else:
                    s.execute(text("UPDATE mouvement_compte SET montant_mineur=:montant "
                                   "WHERE operation_id=:id"),
                              {"montant": montant if ligne["type_operation"] in ("REVENU",) else -montant, "id": operation_id})
                s.execute(text("UPDATE operation SET montant_mineur=:montant, motif_modification=:motif "
                               "WHERE id=:id"), {"montant": montant, "motif": motif, "id": operation_id})
            if entree.categorie_id is not None:
                if ligne["type_operation"] == "REVENU":
                    s.execute(text("UPDATE revenu SET categorie_id=:categorie WHERE operation_id=:id"),
                              {"categorie": entree.categorie_id, "id": operation_id})
                elif ligne["type_operation"] == "DEPENSE":
                    s.execute(text("UPDATE depense SET categorie_id=:categorie WHERE operation_id=:id"),
                              {"categorie": entree.categorie_id, "id": operation_id})
            if entree.nature:
                if ligne["type_operation"] == "REVENU":
                    s.execute(text("UPDATE revenu SET nature=:nature WHERE operation_id=:id"),
                              {"nature": entree.nature, "id": operation_id})
                elif ligne["type_operation"] == "DEPENSE":
                    s.execute(text("UPDATE depense SET nature=:nature WHERE operation_id=:id"),
                              {"nature": entree.nature, "id": operation_id})
            if entree.tiers_id is not None and ligne["type_operation"] == "REVENU":
                s.execute(text("UPDATE revenu SET tiers_id=:tiers WHERE operation_id=:id"),
                          {"tiers": entree.tiers_id, "id": operation_id})
            nouvelle = depot.lire(operation_id)
            HistoriqueRepository(s).journaliser("MODIFICATION", "operation", operation_id,
                                                ancienne=ancienne, nouvelle=nouvelle, motif=motif)
            return self._detail_session(s, operation_id)

    def annuler(self, operation_id: int, entree: AnnulationEntree) -> OperationDetail:
        if not entree.confirmation:
            raise ErreurMetier("CONFIRMATION_REQUISE", "Confirmez explicitement l’annulation irréversible.")
        motif = entree.motif.strip()
        if not motif:
            raise ErreurMetier("MOTIF_REQUIS", "Indiquez le motif d’annulation.", {"champ": "motif"})
        with self.db.ecriture() as s:
            ligne = HistoriqueOperationsRepository(s).lire(operation_id)
            if ligne is None:
                raise non_trouve("Opération", operation_id)
            if ligne["statut"] == "ANNULEE":
                raise ErreurMetier("OPERATION_ANNULEE", "Cette opération est déjà annulée.")
            s.execute(text(
                "UPDATE operation SET statut='ANNULEE', annule_le=:date, motif_annulation=:motif "
                "WHERE id=:id"
            ), {"date": iso_utc(self.horloge()), "motif": motif, "id": operation_id})
            return self._detail_session(s, operation_id)

    def reaffecter(self, operation_id: int, entree: ReaffectationEntree) -> OperationDetail:
        motif = entree.motif.strip()
        if not motif:
            raise ErreurMetier("MOTIF_REQUIS", "Indiquez le motif de réaffectation.", {"champ": "motif"})
        with self.db.ecriture() as s:
            depot = HistoriqueOperationsRepository(s)
            ligne = depot.lire(operation_id)
            if ligne is None:
                raise non_trouve("Opération", operation_id)
            if ligne["type_operation"] != "DEPENSE":
                raise validation("La réaffectation concerne uniquement une dépense.", "operation_id")
            if ligne["statut"] == "ANNULEE":
                raise ErreurMetier("OPERATION_ANNULEE", "Une dépense annulée ne peut pas être réaffectée.")

            paiements = s.execute(text(
                "SELECT id, montant_mineur FROM paiement WHERE depense_id=:id ORDER BY id"
            ), {"id": operation_id}).mappings().all()
            if not paiements:
                raise ErreurMetier("ETAT_INVALIDE", "Cette dépense n'a aucun paiement à réaffecter.")
            devise = DeviseRepository(s).toutes()[ligne["devise_code"]]
            mouvements = depot.mouvements(operation_id)
            if not mouvements:
                raise ErreurMetier("ETAT_INVALIDE", "Cette dépense n'a aucun mouvement de compte.")
            compte_id = mouvements[0]["compte_id"]
            allocations_existantes = [dict(r) for r in s.execute(text(
                "SELECT a.id, a.paiement_id, a.source_id, a.montant_depense_mineur, "
                "a.montant_compte_mineur, a.devise_compte "
                "FROM allocation a JOIN paiement p ON p.id=a.paiement_id "
                "WHERE p.depense_id=:id ORDER BY a.id"
            ), {"id": operation_id}).mappings()]
            if len(allocations_existantes) != len(entree.allocations):
                raise validation("Le nombre d'allocations doit correspondre à la répartition actuelle.", "allocations")
            if any(a["devise_compte"] != ligne["devise_code"] for a in allocations_existantes):
                raise validation("La réaffectation multi-devises n'est pas prise en charge.", "allocations")

            paiements_par_id = {int(p["id"]): int(p["montant_mineur"]) for p in paiements}
            total_par_paiement: dict[int, int] = {}
            montant_par_source: dict[int, int] = {}
            sources = SourceFinancementRepository(s)
            for allocation in entree.allocations:
                if allocation.paiement_id not in paiements_par_id:
                    raise validation("Le paiement ne fait pas partie de cette dépense.", "allocations")
                source = sources.lire(allocation.source_id)
                if source is None:
                    raise non_trouve("Source de financement", allocation.source_id)
                if source["compte_id"] != compte_id or source["devise_code"] != ligne["devise_code"]:
                    raise validation("La source doit appartenir au compte et à la devise de la dépense.", "allocations")
                if source["total_mineur"] is None:
                    raise validation("Cette source n'a pas de montant disponible défini.", "allocations")
                montant = lire_montant(allocation.montant, devise.decimales, "allocations.montant")
                total_par_paiement[allocation.paiement_id] = total_par_paiement.get(allocation.paiement_id, 0) + montant
                montant_par_source[allocation.source_id] = montant_par_source.get(allocation.source_id, 0) + montant

            if any(total_par_paiement.get(paiement_id, 0) != montant
                   for paiement_id, montant in paiements_par_id.items()):
                raise validation("La somme des sources doit égaler chaque paiement.", "allocations")

            allocations_actuelles_par_source: dict[int, int] = {}
            for allocation in allocations_existantes:
                source_id = int(allocation["source_id"])
                allocations_actuelles_par_source[source_id] = (
                    allocations_actuelles_par_source.get(source_id, 0) + int(allocation["montant_compte_mineur"])
                )
            restantes = {
                source.id: source.restant_mineur
                for source in sources.lister(compte_id, ligne["devise_code"])
            }
            for source_id, montant_propose in montant_par_source.items():
                restant_apres_retrait = restantes.get(source_id, 0)
                restant_apres_retrait += allocations_actuelles_par_source.get(source_id, 0)
                if montant_propose > restant_apres_retrait:
                    raise validation("La nouvelle répartition dépasse le restant disponible de la source.", "allocations")

            anciennes = []
            nouvelles = []
            for allocation, allocation_existante in zip(entree.allocations, allocations_existantes):
                if allocation.paiement_id != allocation_existante["paiement_id"]:
                    raise validation("Chaque allocation doit conserver son paiement.", "allocations")
                montant = lire_montant(allocation.montant, devise.decimales, "allocations.montant")
                ancienne_montant = int(allocation_existante["montant_depense_mineur"])
                anciennes.append({
                    "paiement_id": allocation_existante["paiement_id"],
                    "source_id": allocation_existante["source_id"],
                    "montant": ecrire_montant(ancienne_montant, devise.decimales),
                })
                nouvelles.append({
                    "paiement_id": allocation.paiement_id,
                    "source_id": allocation.source_id,
                    "montant": ecrire_montant(montant, devise.decimales),
                })
                s.execute(text(
                    "UPDATE allocation SET paiement_id=:paiement, source_id=:source, "
                    "montant_depense_mineur=:depense, montant_compte_mineur=:compte, "
                    "devise_compte=:devise WHERE id=:allocation_id"
                ), {"allocation_id": allocation_existante["id"], "paiement": allocation.paiement_id,
                    "source": allocation.source_id,
                    "depense": montant, "compte": montant, "devise": ligne["devise_code"]})
            HistoriqueRepository(s).journaliser(
                "REAFFECTATION", "depense", operation_id, motif=motif,
                ancienne={"allocations": anciennes}, nouvelle={"allocations": nouvelles},
            )
            return self._detail_session(s, operation_id)

    def evenements(self, *, periode: str | None, debut: date | None, fin: date | None,
                    type_evenement: str | None, entite_type: str | None,
                    operation_id: int | None, limite: int | None, curseur: str | None) -> ListeEvenements:
        limite = verifier_limite(limite)
        apres = decoder_curseur(curseur, (int,))
        apres_id = None if apres is None else apres[0]
        with self.db.lecture() as s:
            defauts = ParametreRepository(s).lire("periode_defaut")
            choisie = periodes.periode_choisie(periode, defauts.valeur if defauts else "MOIS_COURANT", debut, fin)
            premier, dernier = periodes.bornes(choisie, self.horloge().date(), debut, fin)
            conditions = ["substr(date_heure,1,10)>=:debut", "substr(date_heure,1,10)<=:fin"]
            params = {"debut": premier.isoformat(), "fin": dernier.isoformat(), "limite": limite + 1}
            if type_evenement:
                conditions.append("type_evenement=:type_evenement"); params["type_evenement"] = type_evenement
            if entite_type:
                conditions.append("entite_type=:entite_type"); params["entite_type"] = entite_type
            if operation_id:
                conditions.append("operation_id=:operation_id"); params["operation_id"] = operation_id
            if apres_id:
                conditions.append("id<:apres"); params["apres"] = apres_id
            lignes = [dict(r) for r in s.execute(text(
                "SELECT * FROM evenement_historique WHERE " + " AND ".join(conditions) +
                " ORDER BY id DESC LIMIT :limite"
            ), params).mappings()]
            gardees, suivant = page(lignes, limite, lambda r: [r["id"]])
            sorties = []
            for r in gardees:
                def objet(v):
                    return None if v is None else json.loads(v)
                sorties.append(EvenementSortie(
                    id=r["id"], date_heure=r["date_heure"], type_evenement=r["type_evenement"],
                    entite_type=r["entite_type"], entite_id=r["entite_id"], operation_id=r["operation_id"],
                    ancienne_valeur=objet(r["ancienne_valeur"]), nouvelle_valeur=objet(r["nouvelle_valeur"]),
                    motif=r["motif"],
                ))
            return ListeEvenements(elements=sorties, curseur_suivant=suivant)

    def actions_refusees(self, *, periode: str | None, debut: date | None, fin: date | None,
                         limite: int | None, curseur: str | None) -> ListeActionsRefusees:
        limite = verifier_limite(limite)
        apres = decoder_curseur(curseur, (int,))
        with self.db.lecture() as s:
            defauts = ParametreRepository(s).lire("periode_defaut")
            choisie = periodes.periode_choisie(periode, defauts.valeur if defauts else "MOIS_COURANT", debut, fin)
            premier, dernier = periodes.bornes(choisie, self.horloge().date(), debut, fin)
            params = {"debut": premier.isoformat(), "fin": dernier.isoformat(), "limite": limite + 1}
            conditions = ["substr(date_heure,1,10)>=:debut", "substr(date_heure,1,10)<=:fin"]
            if apres:
                conditions.append("id<:apres"); params["apres"] = apres[0]
            lignes = [dict(r) for r in s.execute(text(
                "SELECT * FROM action_refusee WHERE " + " AND ".join(conditions) +
                " ORDER BY id DESC LIMIT :limite"
            ), params).mappings()]
            gardees, suivant = page(lignes, limite, lambda r: [r["id"]])
            devises = DeviseRepository(s).toutes()
            sorties = []
            for r in gardees:
                decimales = devises[r["devise_code"]].decimales
                sorties.append(ActionRefuseeSortie(
                    id=r["id"], date_heure=r["date_heure"], type_operation=r["type_operation"],
                    compte_id=r["compte_id"],
                    montant={"montant": ecrire_montant(r["montant_mineur"], decimales),
                             "devise": r["devise_code"]},
                    motif_refus=r["motif_refus"],
                ))
            return ListeActionsRefusees(elements=sorties, curseur_suivant=suivant)
