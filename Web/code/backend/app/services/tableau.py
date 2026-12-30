"""Synthèse et analyses du tableau de bord (TDB-01 à TDB-03)."""
from __future__ import annotations

from collections.abc import Callable
from datetime import date, datetime

from app.core import periodes
from app.core.database import BaseDonnees
from app.core.errors import ErreurMetier, validation
from app.core.money import ecrire_montant
from app.models.taux import TauxChange
from app.repositories.epargne import EpargneRepository
from app.repositories.parametres import DeviseRepository, ParametreRepository
from app.repositories.tableau import TableauRepository
from app.services.planificateur import Planificateur
from app.services.taux import convertir_montant, vers_sortie
from app.schemas.communs import Montant
from app.schemas.tableau import Analyse, PatrimoineSortie, PeriodeSortie, TableauDeBord


class ServiceTableau:
    def __init__(self, db: BaseDonnees, horloge: Callable[[], datetime]) -> None:
        self.db = db
        self.horloge = horloge

    def _periode(
        self, s, periode: str | None, debut: date | None, fin: date | None,
    ) -> tuple[str, str, str, date, date]:
        parametre = ParametreRepository(s).lire("periode_defaut")
        choisie = periodes.periode_choisie(periode, parametre.valeur if parametre else "MOIS_COURANT", debut, fin)
        premier, dernier = periodes.bornes(choisie, self.horloge().date(), debut, fin)
        return choisie, premier.isoformat(), dernier.isoformat(), premier, dernier

    def _montant_reference(
        self, s, mineurs: dict[str, int], reference: str,
    ) -> tuple[Montant | None, TauxChange | None]:
        devises = DeviseRepository(s).toutes()
        if reference not in devises or not devises[reference].active:
            raise validation("Devise de référence inconnue ou inactive.", "devise_reference")
        total = 0
        taux = None
        for code, montant in mineurs.items():
            if code == reference:
                total += montant
            else:
                try:
                    conversion = convertir_montant(s, montant, code, reference)
                    total += conversion.montant_cible_mineur
                    taux = conversion.taux
                except ErreurMetier as erreur:
                    if erreur.code == "TAUX_NON_INITIALISE":
                        return None, None
                    raise
        return Montant(montant=ecrire_montant(total, devises[reference].decimales), devise=reference), taux

    def synthese(self, periode: str | None, debut: date | None, fin: date | None) -> TableauDeBord:
        # PRV-11 / S-06 : les états des prévisions sont à jour à chaque ouverture.
        Planificateur(self.db, self.horloge).executer_sans_echo()
        with self.db.lecture() as s:
            choisie, debut_iso, fin_iso, _, _ = self._periode(s, periode, debut, fin)
            depot = TableauRepository(s)
            devises = DeviseRepository(s).toutes()
            parametre = ParametreRepository(s).lire("devise_reference")
            reference = parametre.valeur if parametre else "USD"

            patrimoine_map = {}
            par_devise = []
            for code, mineur in depot.patrimoine():
                par_devise.append({"montant": ecrire_montant(mineur, devises[code].decimales), "devise": code})
                patrimoine_map[code] = mineur
            total_ref = None
            taux_utilise = None
            if len(patrimoine_map) == 0:
                total_ref = {"montant": ecrire_montant(0, devises[reference].decimales), "devise": reference}
            elif all(code == reference for code in patrimoine_map):
                total_ref = {"montant": ecrire_montant(sum(patrimoine_map.values()), devises[reference].decimales), "devise": reference}
            else:
                total_obj, taux_obj = self._montant_reference(s, patrimoine_map, reference)
                total_ref = total_obj.model_dump() if hasattr(total_obj, "model_dump") else total_obj
                taux_utilise = vers_sortie(taux_obj).model_dump() if taux_obj else None

            revenus_obj, _ = self._montant_reference(s, dict(depot.revenus(debut_iso, fin_iso)), reference)
            depenses_obj, _ = self._montant_reference(s, dict(depot.depenses(debut_iso, fin_iso)), reference)
            revenus_obj = revenus_obj.model_dump() if hasattr(revenus_obj, "model_dump") else revenus_obj
            depenses_obj = depenses_obj.model_dump() if hasattr(depenses_obj, "model_dump") else depenses_obj
            epargne_obj, _ = self._montant_reference(
                s, dict(EpargneRepository(s).epargne(debut_iso, fin_iso)), reference,
            )
            epargne_obj = epargne_obj.model_dump() if hasattr(epargne_obj, "model_dump") else epargne_obj

            soldes_par_type = depot.soldes_par_type()
            fonds_disponibles = [
                Montant(
                    montant=ecrire_montant(ligne["disponible_mineur"], devises[ligne["devise_code"]].decimales),
                    devise=ligne["devise_code"],
                )
                for ligne in soldes_par_type
            ]
            soldes_epargne = [
                Montant(
                    montant=ecrire_montant(ligne["epargne_mineur"], devises[ligne["devise_code"]].decimales),
                    devise=ligne["devise_code"],
                )
                for ligne in soldes_par_type
            ]

            def dec(montant: dict | None) -> int | None:
                if montant is None:
                    return None
                texte = montant["montant"]
                signe = -1 if texte.startswith("-") else 1
                entier, _, fraction = texte.partition(".")
                decimales = devises[montant["devise"]].decimales
                mineur = int(entier.replace("-", "")) * (10 ** decimales)
                if fraction:
                    mineur += int(fraction.ljust(decimales, "0"))
                return signe * mineur

            revenus_mineur = dec(revenus_obj)
            depenses_mineur = dec(depenses_obj)
            solde = None if revenus_mineur is None or depenses_mineur is None else {
                "montant": ecrire_montant(revenus_mineur - depenses_mineur, devises[reference].decimales),
                "devise": reference,
            }
            return TableauDeBord(
                periode={"periode": choisie, "debut": debut_iso, "fin": fin_iso},
                patrimoine={"par_devise": par_devise, "total_reference": total_ref,
                            "taux_utilise": taux_utilise},
                fonds_disponibles=fonds_disponibles,
                soldes_epargne=soldes_epargne,
                revenus=revenus_obj,
                depenses_nettes=depenses_obj,
                solde_periode=solde,
                epargne=epargne_obj,
                dettes_restantes={"montant": ecrire_montant(0, devises[reference].decimales), "devise": reference},
                creances_restantes={"montant": ecrire_montant(0, devises[reference].decimales), "devise": reference},
                a_qualifier=depot.a_qualifier(),
                alertes_actives=[],
                budgets=[],
            )

    def repartition(self, periode: str | None, debut: date | None, fin: date | None) -> Analyse:
        with self.db.lecture() as s:
            choisie, debut_iso, fin_iso, _, _ = self._periode(s, periode, debut, fin)
            parametre = ParametreRepository(s).lire("devise_reference")
            reference = parametre.valeur if parametre else "USD"
            devises = DeviseRepository(s).toutes()
            lignes = []
            total_par_devise = {}
            for ligne in TableauRepository(s).repartition(debut_iso, fin_iso):
                total_par_devise[ligne["devise_code"]] = total_par_devise.get(ligne["devise_code"], 0) + ligne["montant_mineur"]
                lignes.append({
                    "categorie_id": ligne["categorie_id"],
                    "categorie": ligne["categorie"],
                    "montant": {"montant": ecrire_montant(ligne["montant_mineur"], devises[ligne["devise_code"]].decimales),
                                "devise": ligne["devise_code"]},
                })
            total_obj, _ = self._montant_reference(s, total_par_devise, reference)
            total_obj = total_obj.model_dump() if hasattr(total_obj, "model_dump") else total_obj
            return Analyse(periode={"periode": choisie, "debut": debut_iso, "fin": fin_iso},
                           lignes=lignes, total=total_obj)

    def evolution(self, periode: str | None, debut: date | None, fin: date | None, pas: str | None) -> Analyse:
        pas = pas or "MOIS"
        if pas not in ("JOUR", "SEMAINE", "MOIS"):
            raise validation("Pas d’évolution inconnu.", "pas")
        with self.db.lecture() as s:
            choisie, debut_iso, fin_iso, _, _ = self._periode(s, periode, debut, fin)
            parametre = ParametreRepository(s).lire("devise_reference")
            reference = parametre.valeur if parametre else "USD"
            devises = DeviseRepository(s).toutes()
            accumulateur = {}
            periodes_incompletes = set()
            periodes_trouvees = set()
            for ligne in TableauRepository(s).evolution(debut_iso, fin_iso):
                jour = date.fromisoformat(ligne["date"])
                if pas == "MOIS":
                    cle = jour.strftime("%Y-%m")
                elif pas == "SEMAINE":
                    cle = (jour - __import__("datetime").timedelta(days=jour.weekday())).isoformat()
                else:
                    cle = ligne["date"]
                periodes_trouvees.add(cle)
                montant = ligne["montant_mineur"]
                code = ligne["devise_code"]
                if code != reference:
                    try:
                        montant = convertir_montant(s, montant, code, reference).montant_cible_mineur
                    except ErreurMetier as erreur:
                        if erreur.code == "TAUX_NON_INITIALISE":
                            periodes_incompletes.add(cle)
                            continue
                        raise
                cle_type = (cle, ligne["type_operation"])
                accumulateur[cle_type] = accumulateur.get(cle_type, 0) + montant
            lignes = []
            for cle in sorted(periodes_trouvees):
                if cle in periodes_incompletes:
                    lignes.append({"periode": cle, "revenus": None, "depenses": None, "montant": None})
                    continue
                revenus = accumulateur.get((cle, "REVENU"), 0)
                depenses = accumulateur.get((cle, "DEPENSE"), 0)
                lignes.append({
                    "periode": cle,
                    "revenus": {"montant": ecrire_montant(revenus, devises[reference].decimales), "devise": reference},
                    "depenses": {"montant": ecrire_montant(depenses, devises[reference].decimales), "devise": reference},
                    "montant": {"montant": ecrire_montant(revenus - depenses, devises[reference].decimales), "devise": reference},
                })
            total = None if periodes_incompletes else sum(
                accumulateur.get((cle, "REVENU"), 0) - accumulateur.get((cle, "DEPENSE"), 0)
                for cle in periodes_trouvees
            )
            return Analyse(
                periode={"periode": choisie, "debut": debut_iso, "fin": fin_iso},
                lignes=lignes,
                total=None if total is None else {
                    "montant": ecrire_montant(total, devises[reference].decimales), "devise": reference,
                },
            )
