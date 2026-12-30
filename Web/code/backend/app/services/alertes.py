"""Évaluation, consultation et historique des alertes."""
from __future__ import annotations

from collections.abc import Callable
from datetime import date, datetime
from decimal import Decimal, ROUND_HALF_UP

from app.core.database import BaseDonnees
from app.core.errors import non_trouve, validation
from app.core.pagination import decoder_curseur, page, verifier_limite
from app.repositories.alertes import AlertesRepository
from app.repositories.parametres import ParametreRepository
from app.schemas.alertes import AlerteEvolutionSortie, AlerteSortie, ListeAlertes
from app.services.notifications import ServiceNotifications
from app.utils.temps import iso_utc


class ServiceAlertes:
    def __init__(self, db: BaseDonnees, horloge: Callable[[], datetime]) -> None:
        self.db = db
        self.horloge = horloge

    def _sortie(self, ligne: dict) -> AlerteSortie:
        return AlerteSortie(
            id=int(ligne["id"]),
            type_alerte=ligne["type_alerte"],
            budget_id=None if ligne["budget_id"] is None else int(ligne["budget_id"]),
            niveau=ligne["niveau"],
            message=ligne["message"],
            creee_le=ligne["creee_le"],
            statut=ligne["statut"],
            resolue_le=ligne["resolue_le"],
        )

    def lister(
        self, statut: str | None, niveau: str | None,
        limite: int | None, curseur: str | None,
    ) -> ListeAlertes:
        if statut is not None and statut not in ("ACTIVE", "RESOLUE"):
            raise validation("Statut d’alerte inconnu.", "statut")
        if niveau is not None and niveau not in ("INFO", "ATTENTION", "CRITIQUE"):
            raise validation("Niveau d’alerte inconnu.", "niveau")
        limite = verifier_limite(limite)
        apres = decoder_curseur(curseur, (int,))
        with self.db.lecture() as s:
            depot = AlertesRepository(s)
            lignes = depot.lister(
                statut, niveau,
                None if apres is None else apres[0], limite + 1,
            )
            gardees, suivant = page(lignes, limite, lambda r: [int(r["id"])])
            return ListeAlertes(
                elements=[self._sortie(r) for r in gardees],
                curseur_suivant=suivant,
            )

    def evolution(self, alerte_id: int) -> list[AlerteEvolutionSortie]:
        with self.db.lecture() as s:
            depot = AlertesRepository(s)
            if depot.lire(alerte_id) is None:
                raise non_trouve("Alerte", alerte_id)
            return [
                AlerteEvolutionSortie(
                    id=int(r["id"]),
                    date_heure=r["date_heure"],
                    ancien_niveau=r["ancien_niveau"],
                    nouveau_niveau=r["nouveau_niveau"],
                    commentaire=r["commentaire"],
                )
                for r in depot.evolution(alerte_id)
            ]

    def evaluation(self) -> list[AlerteSortie]:
        maintenant = iso_utc(self.horloge())
        aujourd_hui = self.horloge().date()
        with self.db.ecriture() as s:
            depot = AlertesRepository(s)
            notifs = ServiceNotifications(self.db, self.horloge)
            seuil_global_param = ParametreRepository(s).lire("seuil_alerte_budget_pct")
            seuil_global = int(seuil_global_param.valeur) if seuil_global_param else 80

            sorties: list[AlerteSortie] = []
            for budget in depot.budgets_actifs():
                debut = date.fromisoformat(budget["periode_debut"])
                fin = date.fromisoformat(budget["periode_fin"])
                if aujourd_hui < debut or aujourd_hui > fin:
                    self._resoudre_budget_inactif(depot, int(budget["id"]), maintenant)
                    continue

                seuil = budget["seuil_alerte_pct"]
                seuil = int(seuil) if seuil is not None else seuil_global
                limite = int(budget["montant_global_mineur"] or 0)
                depense = 0

                if budget["portee"] == "GLOBAL":
                    depense = depot.depenses(
                        budget["devise_code"], debut.isoformat(), fin.isoformat(),
                    )
                else:
                    total_limites = 0
                    depense_categories = 0
                    for limite_categorie in depot.limites_version(int(budget["version_id"])):
                        categorie_id = int(limite_categorie["categorie_id"])
                        montant_limite = int(limite_categorie["montant_limite_mineur"])
                        total_limites += montant_limite
                        depense_categories += depot.depenses(
                            budget["devise_code"], debut.isoformat(), fin.isoformat(),
                            categorie_id,
                        )
                    limite = total_limites
                    depense = depense_categories

                pourcentage = (
                    Decimal(0) if limite == 0 else
                    (Decimal(depense) * Decimal(100) / Decimal(limite)).quantize(
                        Decimal("0.01"), rounding=ROUND_HALF_UP,
                    )
                )

                seuil_alerte = depot.active_budget_type(int(budget["id"]), "BUDGET_SEUIL")
                depassement = depot.active_budget_type(int(budget["id"]), "BUDGET_DEPASSE")

                if limite > 0 and pourcentage >= Decimal(seuil) and depense <= limite:
                    niveau = "CRITIQUE" if pourcentage >= Decimal(95) else "ATTENTION"
                    message = (
                        f"« {budget['libelle']} » atteint {format(pourcentage, 'f')} % "
                        f"de sa limite ({seuil} % configurés)."
                    )
                    if seuil_alerte is None:
                        alerte_id = depot.creer("BUDGET_SEUIL", int(budget["id"]), niveau, message)
                        seuil_alerte = depot.lire(alerte_id)
                        notifs.notifier_nouvelle_alerte(s, seuil_alerte)
                        sorties.append(self._sortie(seuil_alerte))
                    elif seuil_alerte["niveau"] != niveau:
                        depot.changer_niveau(
                            int(seuil_alerte["id"]), seuil_alerte["niveau"], niveau,
                            "Dépassement du seuil mis à jour",
                        )
                        sorties.append(self._sortie(depot.lire(int(seuil_alerte["id"]))))
                elif seuil_alerte is not None:
                    depot.resoudre(int(seuil_alerte["id"]), maintenant)

                if limite > 0 and depense > limite:
                    niveau = "CRITIQUE"
                    excedent = depense - limite
                    message = (
                        f"« {budget['libelle']} » dépasse sa limite "
                        f"de {excedent} unités mineures."
                    )
                    if depassement is None:
                        alerte_id = depot.creer("BUDGET_DEPASSE", int(budget["id"]), niveau, message)
                        depassement = depot.lire(alerte_id)
                        notifs.notifier_nouvelle_alerte(s, depassement)
                        sorties.append(self._sortie(depassement))
                    elif depassement["message"] != message:
                        depot.changer_niveau(
                            int(depassement["id"]), depassement["niveau"], niveau,
                            "Montant dépassé mis à jour",
                        )
                        sorties.append(self._sortie(depot.lire(int(depassement["id"]))))
                elif depassement is not None:
                    depot.resoudre(int(depassement["id"]), maintenant)

            return sorties

    def _resoudre_budget_inactif(
        self, depot: AlertesRepository, budget_id: int, maintenant: str,
    ) -> None:
        for type_alerte in ("BUDGET_SEUIL", "BUDGET_DEPASSE"):
            active = depot.active_budget_type(budget_id, type_alerte)
            if active is not None:
                depot.resoudre(int(active["id"]), maintenant)
