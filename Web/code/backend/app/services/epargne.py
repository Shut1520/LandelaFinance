"""Objectifs, transferts et suivi de l’épargne (EPA-01 à EPA-08)."""
from __future__ import annotations

import calendar
from collections.abc import Callable
from datetime import date, datetime
from decimal import Decimal, ROUND_HALF_UP

from app.core.database import BaseDonnees
from app.core.errors import ErreurMetier, non_trouve, validation
from app.core.money import ecrire_montant, lire_montant
from app.core.pagination import decoder_curseur, page, verifier_limite
from app.repositories.epargne import EpargneRepository
from app.repositories.historique import HistoriqueRepository
from app.repositories.parametres import DeviseRepository
from app.schemas.communs import Montant
from app.schemas.epargne import (
    AbandonObjectifEntree, ContributionEntree, ListeObjectifs, ObjectifEntree,
    ObjectifEpargnePart, ObjectifModification, ObjectifSortie,
    OperationEpargneSortie, ProjectionEpargne, RetraitEpargneEntree,
    SyntheseEpargne,
)
from app.schemas.saisie import TransfertEntree
from app.services.saisie import ServiceSaisie


class ServiceEpargne:
    def __init__(self, db: BaseDonnees, horloge: Callable[[], datetime]) -> None:
        self.db = db
        self.horloge = horloge

    def _projection(
        self, objectif: dict, epargne: int, rythme_net: int,
        aujourd_hui: date, decimales: int,
    ) -> ProjectionEpargne:
        cible = int(objectif["montant_cible_mineur"])
        restant = max(0, cible - epargne)
        mensuel = None
        date_estimee = aujourd_hui if restant == 0 else None
        limite = objectif["date_limite"]
        if limite is not None:
            date_limite = date.fromisoformat(limite)
            if restant == 0:
                mensuel = 0
            elif date_limite >= aujourd_hui:
                mois = (date_limite.year - aujourd_hui.year) * 12 + date_limite.month - aujourd_hui.month
                if date_limite.day < aujourd_hui.day:
                    mois -= 1
                mois = max(1, mois)
                mensuel = (restant + mois - 1) // mois

        if restant > 0 and rythme_net > 0:
            cree_le = date.fromisoformat(str(objectif["cree_le"])[:10])
            mois_ecoules = max(1, (aujourd_hui.year - cree_le.year) * 12 + aujourd_hui.month - cree_le.month)
            rythme_mensuel = rythme_net // mois_ecoules
            if rythme_mensuel > 0:
                mois_necessaires = (restant + rythme_mensuel - 1) // rythme_mensuel
                indice_mois = aujourd_hui.year * 12 + aujourd_hui.month - 1 + mois_necessaires
                annee, indice = divmod(indice_mois, 12)
                if annee <= date.max.year:
                    mois = indice + 1
                    jour = min(aujourd_hui.day, calendar.monthrange(annee, mois)[1])
                    date_estimee = date(annee, mois, jour)

        montant_mensuel = None if mensuel is None else Montant(
            montant=ecrire_montant(mensuel, decimales), devise=objectif["devise_code"],
        )
        return ProjectionEpargne(
            montant_mensuel_requis=montant_mensuel,
            date_atteinte_estimee=date_estimee,
        )

    def _sortie(self, s, objectif: dict) -> ObjectifSortie:
        depot = EpargneRepository(s)
        devises = DeviseRepository(s).toutes()
        code = objectif["devise_code"]
        decimales = devises[code].decimales
        epargne = depot.solde(int(objectif["compte_epargne_id"]), code)
        cible = int(objectif["montant_cible_mineur"])
        progression = (Decimal(epargne) * Decimal(100) / Decimal(cible)).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP,
        )
        historique = [
            OperationEpargneSortie(
                operation_id=int(ligne["operation_id"]),
                sens=ligne["sens"],
                date_operation=ligne["date_operation"],
                montant=Montant(
                    montant=ecrire_montant(int(ligne["montant_mineur"]), devises[ligne["devise_code"]].decimales),
                    devise=ligne["devise_code"],
                ),
                statut=ligne["statut"],
                compte_source_id=int(ligne["compte_source_id"]),
                compte_destination_id=int(ligne["compte_destination_id"]),
            )
            for ligne in depot.historique(int(objectif["id"]))
        ]
        return ObjectifSortie(
            id=int(objectif["id"]),
            nom=objectif["nom"],
            cible=Montant(montant=ecrire_montant(cible, decimales), devise=code),
            epargne=Montant(montant=ecrire_montant(epargne, decimales), devise=code),
            progression_pct=format(progression, "f"),
            date_limite=objectif["date_limite"],
            description=objectif["description"],
            compte_epargne_id=int(objectif["compte_epargne_id"]),
            statut=objectif["statut"],
            projection=self._projection(
                objectif, epargne, depot.epargne_nette(int(objectif["id"])),
                self.horloge().date(), decimales,
            ),
            historique=historique,
        )

    def lister(self, *, statut: str | None, limite: int | None, curseur: str | None) -> ListeObjectifs:
        if statut is not None and statut not in ("EN_COURS", "ATTEINT", "ABANDONNE"):
            raise validation("Statut d’objectif inconnu.", "statut")
        limite = verifier_limite(limite)
        apres = decoder_curseur(curseur, (int,))
        with self.db.lecture() as s:
            objectifs = EpargneRepository(s).lister(
                statut, None if apres is None else apres[0], limite + 1,
            )
            gardes, suivant = page(objectifs, limite, lambda o: [int(o["id"])])
            return ListeObjectifs(
                elements=[self._sortie(s, objectif) for objectif in gardes],
                curseur_suivant=suivant,
            )

    def lire(self, objectif_id: int) -> ObjectifSortie:
        with self.db.lecture() as s:
            objectif = EpargneRepository(s).lire(objectif_id)
            if objectif is None:
                raise non_trouve("Objectif d’épargne", objectif_id)
            return self._sortie(s, objectif)

    def creer(self, entree: ObjectifEntree) -> ObjectifSortie:
        nom = " ".join(entree.nom.split())
        if not nom:
            raise validation("Le nom de l’objectif est obligatoire.", "nom")
        with self.db.ecriture() as s:
            depot = EpargneRepository(s)
            compte = depot.compte(entree.compte_epargne_id)
            if compte is None:
                raise non_trouve("Compte", entree.compte_epargne_id)
            if not compte["actif"]:
                raise ErreurMetier("COMPTE_INACTIF", "Ce compte est désactivé : réactivez-le avant de l’associer à un objectif.")
            devise = DeviseRepository(s).toutes().get(entree.devise)
            if devise is None or not devise.active:
                raise validation("Devise inconnue ou inactive.", "devise")
            if not depot.compte_tient(entree.compte_epargne_id, entree.devise):
                raise ErreurMetier("DEVISE_NON_TENUE", "Le compte d’épargne ne tient pas cette devise.",
                                   {"champ": "devise", "devise": entree.devise})
            if depot.objectif_en_cours(entree.compte_epargne_id) is not None:
                raise ErreurMetier("ETAT_INVALIDE", "Ce compte d’épargne est déjà associé à un objectif en cours.")
            cible = lire_montant(entree.cible, devise.decimales, "cible")
            objectif_id = depot.creer(
                nom, cible, entree.devise,
                None if entree.date_limite is None else entree.date_limite.isoformat(),
                None if entree.description is None else entree.description.strip() or None,
                entree.compte_epargne_id,
            )
            depot.recalculer_statut_compte(entree.compte_epargne_id)
            objectif = depot.lire(objectif_id)
            HistoriqueRepository(s).journaliser(
                "CREATION", "objectif_epargne", objectif_id,
                nouvelle={
                    "nom": nom, "montant_cible_mineur": cible,
                    "devise_code": entree.devise, "compte_epargne_id": entree.compte_epargne_id,
                },
            )
            return self._sortie(s, objectif)

    def modifier(self, objectif_id: int, entree: ObjectifModification) -> ObjectifSortie:
        champs_entree = entree.model_dump(exclude_unset=True)
        if not champs_entree:
            raise validation("Indiquez au moins un champ à modifier.", "objectif")
        with self.db.ecriture() as s:
            depot = EpargneRepository(s)
            objectif = depot.lire(objectif_id)
            if objectif is None:
                raise non_trouve("Objectif d’épargne", objectif_id)
            if objectif["statut"] != "EN_COURS":
                raise ErreurMetier("ETAT_INVALIDE", "Seul un objectif en cours peut être modifié.")
            devise = DeviseRepository(s).toutes()[objectif["devise_code"]]
            champs = {}
            if "nom" in champs_entree:
                nom = " ".join((champs_entree["nom"] or "").split())
                if not nom:
                    raise validation("Le nom de l’objectif est obligatoire.", "nom")
                champs["nom"] = nom
            if "cible" in champs_entree:
                champs["montant_cible_mineur"] = lire_montant(
                    champs_entree["cible"], devise.decimales, "cible",
                )
            if "date_limite" in champs_entree:
                valeur = champs_entree["date_limite"]
                champs["date_limite"] = None if valeur is None else valeur.isoformat()
            if "description" in champs_entree:
                champs["description"] = (champs_entree["description"] or "").strip() or None

            avant = {
                "nom": objectif["nom"],
                "montant_cible_mineur": int(objectif["montant_cible_mineur"]),
                "date_limite": objectif["date_limite"],
                "description": objectif["description"],
                "statut": objectif["statut"],
            }
            depot.modifier(objectif_id, champs)
            depot.recalculer_statut_compte(int(objectif["compte_epargne_id"]))
            nouveau = depot.lire(objectif_id)
            apres = {
                "nom": nouveau["nom"],
                "montant_cible_mineur": int(nouveau["montant_cible_mineur"]),
                "date_limite": nouveau["date_limite"],
                "description": nouveau["description"],
                "statut": nouveau["statut"],
            }
            HistoriqueRepository(s).journaliser(
                "MODIFICATION", "objectif_epargne", objectif_id, ancienne=avant, nouvelle=apres,
            )
            return self._sortie(s, nouveau)

    def abandonner(self, objectif_id: int, entree: AbandonObjectifEntree) -> ObjectifSortie:
        with self.db.ecriture() as s:
            depot = EpargneRepository(s)
            objectif = depot.lire(objectif_id)
            if objectif is None:
                raise non_trouve("Objectif d’épargne", objectif_id)
            if objectif["statut"] != "EN_COURS":
                raise ErreurMetier("ETAT_INVALIDE", "Seul un objectif en cours peut être abandonné.")
            depot.changer_statut(objectif_id, "ABANDONNE")
            HistoriqueRepository(s).journaliser(
                "ANNULATION", "objectif_epargne", objectif_id,
                ancienne={"statut": "EN_COURS"}, nouvelle={"statut": "ABANDONNE"},
                motif=(entree.motif or "").strip() or None,
            )
            return self._sortie(s, depot.lire(objectif_id))

    def contribuer(self, objectif_id: int, entree: ContributionEntree):
        with self.db.ecriture() as s:
            depot = EpargneRepository(s)
            objectif = depot.lire(objectif_id)
            if objectif is None:
                raise non_trouve("Objectif d’épargne", objectif_id)
            if objectif["statut"] == "ABANDONNE":
                raise ErreurMetier("ETAT_INVALIDE", "Un objectif abandonné ne peut plus recevoir de contribution.")
            compte_source = depot.compte(entree.compte_source_id)
            if compte_source is None:
                raise non_trouve("Compte", entree.compte_source_id)
            if compte_source["est_epargne"]:
                raise validation("La contribution doit provenir d’un compte de fonds disponibles.", "compte_source_id")
            return ServiceSaisie(self.db, self.horloge).transfert_dans_session(
                s,
                TransfertEntree(
                    compte_source_id=entree.compte_source_id,
                    devise_source=entree.devise,
                    compte_destination_id=int(objectif["compte_epargne_id"]),
                    devise_destination=objectif["devise_code"],
                    montant=entree.montant,
                    date_operation=entree.date_operation,
                    description=f"Contribution — {objectif['nom']}",
                ),
                (objectif_id, "CONTRIBUTION"),
            )

    def retirer(self, objectif_id: int, entree: RetraitEpargneEntree):
        with self.db.ecriture() as s:
            depot = EpargneRepository(s)
            objectif = depot.lire(objectif_id)
            if objectif is None:
                raise non_trouve("Objectif d’épargne", objectif_id)
            compte_destination = depot.compte(entree.compte_destination_id)
            if compte_destination is None:
                raise non_trouve("Compte", entree.compte_destination_id)
            if compte_destination["est_epargne"]:
                raise validation("Le retrait doit revenir vers un compte de fonds disponibles.", "compte_destination_id")
            if entree.devise != objectif["devise_code"]:
                raise validation("Le retrait doit utiliser la devise de l’objectif.", "devise")
            return ServiceSaisie(self.db, self.horloge).transfert_dans_session(
                s,
                TransfertEntree(
                    compte_source_id=int(objectif["compte_epargne_id"]),
                    devise_source=objectif["devise_code"],
                    compte_destination_id=entree.compte_destination_id,
                    devise_destination=objectif["devise_code"],
                    montant=entree.montant,
                    date_operation=entree.date_operation,
                    description=f"Retrait — {objectif['nom']}",
                ),
                (objectif_id, "RETRAIT"),
            )

    def synthese(self) -> SyntheseEpargne:
        with self.db.lecture() as s:
            depot = EpargneRepository(s)
            devises = DeviseRepository(s).toutes()
            donnees = depot.synthese()

            def montants(par_devise: dict[str, int]) -> list[Montant]:
                return [
                    Montant(montant=ecrire_montant(montant, devises[code].decimales), devise=code)
                    for code, montant in sorted(par_devise.items())
                ]

            return SyntheseEpargne(
                fonds_disponibles=montants(dict(depot.soldes_par_type(False))),
                par_devise=montants(donnees["par_devise"]),
                par_objectif=[ObjectifEpargnePart(
                    objectif_id=part["objectif_id"], nom=part["nom"],
                    montant=Montant(
                        montant=ecrire_montant(part["montant_mineur"], devises[part["devise_code"]].decimales),
                        devise=part["devise_code"],
                    ),
                    statut=part["statut"],
                ) for part in donnees["par_objectif"]],
                epargne_libre=montants(donnees["epargne_libre"]),
            )
