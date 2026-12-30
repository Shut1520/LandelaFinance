"""Budgets globaux ou par catégories BUD-01 à BUD-06."""
from __future__ import annotations

from collections.abc import Callable
from datetime import date, datetime, timedelta
from decimal import Decimal, ROUND_HALF_UP

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import BaseDonnees
from app.core.errors import ErreurMetier, non_trouve, validation
from app.core.money import ecrire_montant, lire_montant
from app.core.pagination import decoder_curseur, page, verifier_limite
from app.repositories.budgets import BudgetsRepository
from app.repositories.historique import HistoriqueRepository
from app.repositories.parametres import DeviseRepository, ParametreRepository
from app.schemas.budgets import (
    BudgetEntree, BudgetModification, BudgetSortie, BudgetVersionSortie,
    ListeBudgets, SuiviBudget, SuiviCategorieSortie,
)
from app.schemas.communs import Montant


class ServiceBudgets:
    def __init__(self, db: BaseDonnees, horloge: Callable[[], datetime]) -> None:
        self.db = db
        self.horloge = horloge

    def _decimales(self, s: Session, code: str) -> int:
        devise = DeviseRepository(s).toutes().get(code)
        if devise is None or not devise.active:
            raise validation("Devise inconnue ou inactive.", "devise")
        return devise.decimales

    def _version_sortie(
        self, s: Session, budget: dict, version: dict,
    ) -> BudgetVersionSortie:
        decimales = self._decimales(s, budget["devise_code"])
        limites = []
        for limite in BudgetsRepository(s).limites(int(version["id"])):
            limites.append({
                "categorie_id": int(limite["categorie_id"]),
                "categorie": limite["categorie"],
                "montant": Montant(
                    montant=ecrire_montant(int(limite["montant_limite_mineur"]), decimales),
                    devise=budget["devise_code"],
                ),
            })
        montant = version["montant_global_mineur"]
        return BudgetVersionSortie(
            numero=int(version["numero"]),
            montant_global=None if montant is None else Montant(
                montant=ecrire_montant(int(montant), decimales),
                devise=budget["devise_code"],
            ),
            limites=limites,
            valide_du=version["valide_du"],
            valide_au=version["valide_au"],
            motif=version["motif"],
        )

    def _sortie(self, s: Session, budget: dict, historique: bool = False) -> BudgetSortie:
        depot = BudgetsRepository(s)
        courante = depot.version_courante(int(budget["id"]))
        if courante is None:
            toutes = depot.versions(int(budget["id"]))
            if not toutes:
                raise ErreurMetier("INTERNE", "Ce budget n’a aucune version.")
            courante = toutes[0]
        versions = [self._version_sortie(s, budget, v) for v in depot.versions(int(budget["id"]))]
        return BudgetSortie(
            id=int(budget["id"]),
            libelle=budget["libelle"],
            portee=budget["portee"],
            devise=budget["devise_code"],
            periode_debut=budget["periode_debut"],
            periode_fin=budget["periode_fin"],
            seuil_alerte_pct=budget["seuil_alerte_pct"],
            statut=budget["statut"],
            version=self._version_sortie(s, budget, courante),
            versions=versions if historique else [],
        )

    def lister(
        self, statut: str | None, limite: int | None, curseur: str | None,
    ) -> ListeBudgets:
        if statut is not None and statut not in ("ACTIF", "CLOTURE"):
            raise validation("Statut de budget inconnu.", "statut")
        limite = verifier_limite(limite)
        apres = decoder_curseur(curseur, (int,))
        with self.db.lecture() as s:
            depot = BudgetsRepository(s)
            lignes = depot.lister(
                statut, None if apres is None else apres[0], limite + 1,
            )
            gardees, suivant = page(lignes, limite, lambda r: [int(r["id"])])
            return ListeBudgets(
                elements=[self._sortie(s, r) for r in gardees],
                curseur_suivant=suivant,
            )

    def lire(self, budget_id: int) -> BudgetSortie:
        with self.db.lecture() as s:
            depot = BudgetsRepository(s)
            budget = depot.lire(budget_id)
            if budget is None:
                raise non_trouve("Budget", budget_id)
            return self._sortie(s, budget, historique=True)

    def creer(self, entree: BudgetEntree) -> BudgetSortie:
        libelle = " ".join(entree.libelle.split())
        if not libelle:
            raise validation("Le libellé du budget est obligatoire.", "libelle")
        if entree.periode_fin < entree.periode_debut:
            raise validation("La date de fin doit suivre la date de début.", "periode_fin")
        if entree.portee == "GLOBAL" and entree.montant_global is None:
            raise validation("Un budget global exige montant_global.", "montant_global")
        if entree.portee == "PAR_CATEGORIE" and not entree.limites:
            raise validation("Un budget par catégorie exige au moins une limite.", "limites")

        with self.db.ecriture() as s:
            decimales = self._decimales(s, entree.devise)
            depot = BudgetsRepository(s)
            seuil = entree.seuil_alerte_pct
            if seuil is None:
                param = ParametreRepository(s).lire("seuil_alerte_budget_pct")
                seuil = int(param.valeur) if param is not None else 80

            montant_global = None
            if entree.montant_global is not None:
                montant_global = lire_montant(entree.montant_global, decimales, "montant_global")

            limites: list[tuple[int, int]] = []
            if entree.limites:
                ids: set[int] = set()
                for limite in entree.limites:
                    categorie = depot.categorie_lire(limite.categorie_id)
                    if categorie is None:
                        raise non_trouve("Catégorie", limite.categorie_id)
                    if categorie["sens"] != "DEPENSE" or not categorie["active"]:
                        raise validation("La catégorie doit être active et être une catégorie de dépense.", "limites")
                    if limite.categorie_id in ids:
                        raise validation("Une catégorie ne peut apparaître qu’une fois.", "limites")
                    ids.add(limite.categorie_id)
                    limites.append((
                        limite.categorie_id,
                        lire_montant(limite.montant, decimales, "limites.montant"),
                    ))

            budget_id = depot.creer(
                libelle, entree.portee, entree.devise,
                entree.periode_debut.isoformat(), entree.periode_fin.isoformat(), seuil,
            )
            version_id = depot.creer_version(
                budget_id, 1, montant_global, entree.periode_debut.isoformat(), None,
            )
            for categorie_id, montant in limites:
                depot.ajouter_limite(version_id, categorie_id, montant)
            HistoriqueRepository(s).journaliser(
                "CREATION", "budget", budget_id,
                nouvelle={
                    "libelle": libelle, "portee": entree.portee,
                    "devise_code": entree.devise,
                    "periode_debut": entree.periode_debut.isoformat(),
                    "periode_fin": entree.periode_fin.isoformat(),
                    "seuil_alerte_pct": seuil,
                },
            )
            budget = depot.lire(budget_id)
            return self._sortie(s, budget, historique=True)

    def modifier(self, budget_id: int, entree: BudgetModification) -> BudgetSortie:
        motif = " ".join(entree.motif.split())
        if not motif:
            raise ErreurMetier("MOTIF_REQUIS", "Indiquez le motif de la modification.")
        today = self.horloge().date()
        with self.db.ecriture() as s:
            depot = BudgetsRepository(s)
            budget = depot.lire(budget_id)
            if budget is None:
                raise non_trouve("Budget", budget_id)
            if budget["statut"] != "ACTIF":
                raise ErreurMetier("ETAT_INVALIDE", "Un budget clôturé ne peut plus être modifié.")
            debut = date.fromisoformat(budget["periode_debut"])
            fin = date.fromisoformat(budget["periode_fin"])
            if today < debut or today > fin:
                raise ErreurMetier("ETAT_INVALIDE", "La modification n’est possible que pendant la période du budget.")

            decimales = self._decimales(s, budget["devise_code"])
            courante = depot.version_courante(budget_id)
            if courante is None:
                toutes_versions = depot.versions(budget_id)
                if not toutes_versions:
                    raise ErreurMetier("INTERNE", "Ce budget n’a aucune version.")
                courante = toutes_versions[0]

            if entree.seuil_alerte_pct is not None:
                s.execute(
                    text("UPDATE budget SET seuil_alerte_pct=:seuil WHERE id=:id"),
                    {"seuil": entree.seuil_alerte_pct, "id": budget_id},
                )
                budget["seuil_alerte_pct"] = entree.seuil_alerte_pct

            montant_global = courante["montant_global_mineur"]
            if entree.montant_global is not None:
                montant_global = lire_montant(entree.montant_global, decimales, "montant_global")

            limites: list[tuple[int, int]] = []
            if entree.limites is not None:
                ids: set[int] = set()
                for limite in entree.limites:
                    categorie = depot.categorie_lire(limite.categorie_id)
                    if categorie is None:
                        raise non_trouve("Catégorie", limite.categorie_id)
                    if categorie["sens"] != "DEPENSE" or not categorie["active"]:
                        raise validation("La catégorie doit être active et être une catégorie de dépense.", "limites")
                    if limite.categorie_id in ids:
                        raise validation("Une catégorie ne peut apparaître qu’une fois.", "limites")
                    ids.add(limite.categorie_id)
                    limites.append((
                        limite.categorie_id,
                        lire_montant(limite.montant, decimales, "limites.montant"),
                    ))
            if budget["portee"] == "GLOBAL" and entree.montant_global is None:
                # Keep the existing global amount when the request only changes threshold.
                montant_global = courante["montant_global_mineur"]

            veille = (today - timedelta(days=1)).isoformat()
            depot.cloturer_version(int(courante["id"]), veille)
            nouvelle_id = depot.creer_version(
                budget_id, int(courante["numero"]) + 1,
                montant_global, today.isoformat(), motif,
            )
            if budget["portee"] == "PAR_CATEGORIE" and entree.limites is not None:
                for categorie_id, montant in limites:
                    depot.ajouter_limite(nouvelle_id, categorie_id, montant)
            elif budget["portee"] == "PAR_CATEGORIE":
                for limite in depot.limites(int(courante["id"])):
                    depot.ajouter_limite(nouvelle_id, int(limite["categorie_id"]), int(limite["montant_limite_mineur"]))

            HistoriqueRepository(s).journaliser(
                "MODIFICATION", "budget", budget_id,
                ancienne={
                    "numero": int(courante["numero"]),
                    "montant_global_mineur": courante["montant_global_mineur"],
                },
                nouvelle={"numero": int(courante["numero"]) + 1, "motif": motif},
                motif=motif,
            )
            budget = depot.lire(budget_id)
            return self._sortie(s, budget, historique=True)

    def cloturer(self, budget_id: int) -> BudgetSortie:
        with self.db.ecriture() as s:
            depot = BudgetsRepository(s)
            budget = depot.lire(budget_id)
            if budget is None:
                raise non_trouve("Budget", budget_id)
            if budget["statut"] == "CLOTURE":
                raise ErreurMetier("ETAT_INVALIDE", "Ce budget est déjà clôturé.")
            today = self.horloge().date()
            fin = date.fromisoformat(budget["periode_fin"])
            if today < fin:
                raise ErreurMetier("ETAT_INVALIDE", "La clôture n’est possible qu’à la fin de la période.")
            courante = depot.version_courante(budget_id)
            if courante is None:
                versions = depot.versions(budget_id)
                if not versions:
                    raise ErreurMetier("INTERNE", "Ce budget n’a aucune version.")
                courante = versions[0]
            depot.cloturer_version(int(courante["id"]), budget["periode_fin"])
            depot.cloturer(budget_id)
            HistoriqueRepository(s).journaliser(
                "ANNULATION", "budget", budget_id,
                ancienne={"statut": "ACTIF"}, nouvelle={"statut": "CLOTURE"},
            )
            return self._sortie(s, depot.lire(budget_id), historique=True)

    def _suivi_periode(
        self, s: Session, budget: dict, debut_req: date, fin_req: date,
    ) -> dict:
        """Limite, dépense nette et détail par catégorie d'un budget sur une période.

        La période demandée est intersectée avec celle du budget et avec la
        validité de chaque version (même règle que le suivi BUD-06). La limite
        affichée est celle de la version courante. Partagé avec les rapports
        (RAP-01) et la comparaison (ANA-03), qui réutilisent l'écran Budgets.
        """
        depot = BudgetsRepository(s)
        budget_id = int(budget["id"])
        debut = max(debut_req, date.fromisoformat(budget["periode_debut"]))
        fin = min(fin_req, date.fromisoformat(budget["periode_fin"]))
        depense = 0
        if debut <= fin:
            for version in depot.versions(budget_id):
                v_debut = max(debut, date.fromisoformat(version["valide_du"]))
                v_fin = fin if version["valide_au"] is None else min(fin, date.fromisoformat(version["valide_au"]))
                if v_debut <= v_fin:
                    depense += depot.depenses_periode(
                        budget["devise_code"], v_debut.isoformat(), v_fin.isoformat(),
                    )
        courante = depot.version_courante(budget_id)
        if courante is None:
            versions = depot.versions(budget_id)
            if not versions:
                raise ErreurMetier("INTERNE", "Ce budget n’a aucune version.")
            courante = versions[0]
        limite = int(courante["montant_global_mineur"] or 0)
        par_categorie: list[dict] = []
        if budget["portee"] == "PAR_CATEGORIE":
            limite = 0
            for ligne in depot.limites(int(courante["id"])):
                montant_limite = int(ligne["montant_limite_mineur"])
                montant_depense = 0
                if debut <= fin:
                    for version in depot.versions(budget_id):
                        limites = {
                            int(l["categorie_id"]): int(l["montant_limite_mineur"])
                            for l in depot.limites(int(version["id"]))
                        }
                        if int(ligne["categorie_id"]) not in limites:
                            continue
                        v_debut = max(debut, date.fromisoformat(version["valide_du"]))
                        v_fin = fin if version["valide_au"] is None else min(fin, date.fromisoformat(version["valide_au"]))
                        if v_debut <= v_fin:
                            montant_depense += depot.depenses_periode(
                                budget["devise_code"], v_debut.isoformat(), v_fin.isoformat(),
                                int(ligne["categorie_id"]),
                            )
                limite += montant_limite
                par_categorie.append({
                    "categorie_id": int(ligne["categorie_id"]),
                    "categorie": ligne["categorie"],
                    "limite_mineur": montant_limite,
                    "depense_mineur": montant_depense,
                })
        return {"limite_mineur": limite, "depense_mineur": depense, "par_categorie": par_categorie}

    def suivi(self, budget_id: int) -> SuiviBudget:
        with self.db.lecture() as s:
            depot = BudgetsRepository(s)
            budget = depot.lire(budget_id)
            if budget is None:
                raise non_trouve("Budget", budget_id)
            decimales = self._decimales(s, budget["devise_code"])
            debut = date.fromisoformat(budget["periode_debut"])
            fin = date.fromisoformat(budget["periode_fin"])
            calcul = self._suivi_periode(s, budget, debut, fin)
            depense = calcul["depense_mineur"]
            limite = calcul["limite_mineur"]
            par_categorie: list[SuiviCategorieSortie] = []
            for ligne in calcul["par_categorie"]:
                montant_limite = ligne["limite_mineur"]
                montant_depense = ligne["depense_mineur"]
                reste_cat = max(0, montant_limite - montant_depense)
                pct_cat = (
                    Decimal(montant_depense) * Decimal(100) / Decimal(montant_limite)
                ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                par_categorie.append(SuiviCategorieSortie(
                    categorie_id=ligne["categorie_id"],
                    categorie=ligne["categorie"],
                    depense=Montant(
                        montant=ecrire_montant(montant_depense, decimales),
                        devise=budget["devise_code"],
                    ),
                    limite=Montant(
                        montant=ecrire_montant(montant_limite, decimales),
                        devise=budget["devise_code"],
                    ),
                    reste=Montant(
                        montant=ecrire_montant(reste_cat, decimales),
                        devise=budget["devise_code"],
                    ),
                    consommation_pct=format(pct_cat, "f"),
                ))

            reste = max(0, limite - depense)
            pct = Decimal(0) if limite == 0 else (
                Decimal(depense) * Decimal(100) / Decimal(limite)
            ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            today = self.horloge().date()
            jours_total = max(1, (fin - debut).days + 1)
            jours_ecoules = min(jours_total, max(0, (today - debut).days + 1))
            projection = (
                Decimal(depense) * Decimal(jours_total) / Decimal(jours_ecoules)
                if jours_ecoules > 0 else Decimal(depense)
            )
            projection_mineur = int(projection.quantize(Decimal("1"), rounding=ROUND_HALF_UP))
            return SuiviBudget(
                budget_id=budget_id,
                depense=Montant(
                    montant=ecrire_montant(depense, decimales),
                    devise=budget["devise_code"],
                ),
                limite=Montant(
                    montant=ecrire_montant(limite, decimales),
                    devise=budget["devise_code"],
                ),
                reste=Montant(
                    montant=ecrire_montant(reste, decimales),
                    devise=budget["devise_code"],
                ),
                consommation_pct=format(pct, "f"),
                par_categorie=par_categorie,
                projection_fin_periode=Montant(
                    montant=ecrire_montant(projection_mineur, decimales),
                    devise=budget["devise_code"],
                ),
            )
