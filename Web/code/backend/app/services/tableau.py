"""Synthèse et analyses du tableau de bord (TDB-01 à TDB-03)."""
from __future__ import annotations

from collections.abc import Callable
from datetime import date, datetime

from app.core import periodes
from app.core.database import Database
from app.core.errors import ErreurMetier, validation
from app.core.money import ecrire_montant
from app.repositories.parametres import DeviseRepository, ParametreRepository
from app.repositories.tableau import TableauRepository
from app.services.taux import convertir_montant, taux_non_initialise
from app.repositories.taux import TauxRepository
from app.services.taux import vers_sortie
from app.schemas.tableau import Analyse, PatrimoineSortie, PeriodeSortie, TableauDeBord


class ServiceTableau:
    def __init__(self, db: Database, horloge: Callable[[], datetime]) -> None:
        self.db = db
        self.horloge = horloge

    def _periode(self, s, periode: str | None, debut: date | None, fin: date | None) -> tuple[str, str, date, date]:
        parametre = ParametreRepository(s).lire("periode_defaut")
        choisie = periodes.periode_choisie(periode, parametre.valeur if parametre else "MOIS_COURANT", debut, fin)
        premier, dernier = periodes.bornes(choisie, self.horloge().date(), debut, fin)
        return choisie, premier.isoformat(), dernier.isoformat(), premier, dernier

    def _montant_reference(self, s, mineurs: dict[str, int], reference: str) -> tuple[object, object | None]:
        from app.schemas.communs import Montant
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
                except ErreurMetier:
                    return Montant(montant=ecrire_montant(0, devises[reference].decimales), devise=reference), None
        return Montant(montant=ecrire_montant(total, devises[reference].decimales), devise=reference), taux

    def synthese(self, periode: str | None, debut: date | None, fin: date | None) -> TableauDeBord:
        with self.db.lecture() as s:
            choisie, debut_iso, fin_iso, premier, dernier = self._periode(s, periode, debut, fin)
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
                try:
                    total_obj, taux_obj = self._montant_reference(s, patrimoine_map, reference)
                    total_ref = total_obj.model_dump() if hasattr(total_obj, "model_dump") else total_obj
                    taux_utilise = vers_sortie(taux_obj).model_dump() if taux_obj else None
                except ErreurMetier:
                    total_ref = None

            revenus_obj, taux_revenus = self._montant_reference(s, dict(depot.revenus(debut_iso, fin_iso)), reference)
            depenses_obj, taux_depenses = self._montant_reference(s, dict(depot.depenses(debut_iso, fin_iso)), reference)
            revenus_obj = revenus_obj.model_dump() if hasattr(revenus_obj, "model_dump") else revenus_obj
            depenses_obj = depenses_obj.model_dump() if hasattr(depenses_obj, "model_dump") else depenses_obj

            def dec(montant: dict) -> int:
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
            solde = {"montant": ecrire_montant(revenus_mineur - depenses_mineur, devises[reference].decimales),
                     "devise": reference}
            epargne = {"montant": ecrire_montant(0, devises[reference].decimales), "devise": reference}
            return TableauDeBord(
                periode={"periode": choisie, "debut": debut_iso, "fin": fin_iso},
                patrimoine={"par_devise": par_devise, "total_reference": total_ref,
                            "taux_utilise": taux_utilise},
                revenus=revenus_obj,
                depenses_nettes=depenses_obj,
                solde_periode=solde,
                epargne=epargne,
                dettes_restantes=epargne.copy(),
                creances_restantes=epargne.copy(),
                a_qualifier=depot.a_qualifier(),
                alertes_actives=[],
                budgets=[],
            )

    def repartition(self, periode: str | None, debut: date | None, fin: date | None) -> Analyse:
        with self.db.lecture() as s:
            choisie, debut_iso, fin_iso, premier, dernier = self._periode(s, periode, debut, fin)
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
            total_obj, taux = self._montant_reference(s, total_par_devise, reference)
            total_obj = total_obj.model_dump() if hasattr(total_obj, "model_dump") else total_obj
            return Analyse(periode={"periode": choisie, "debut": debut_iso, "fin": fin_iso},
                           lignes=lignes, total=total_obj)

    def evolution(self, periode: str | None, debut: date | None, fin: date | None, pas: str | None) -> Analyse:
        pas = pas or "MOIS"
        if pas not in ("JOUR", "SEMAINE", "MOIS"):
            raise validation("Pas d’évolution inconnu.", "pas")
        with self.db.lecture() as s:
            choisie, debut_iso, fin_iso, premier, dernier = self._periode(s, periode, debut, fin)
            parametre = ParametreRepository(s).lire("devise_reference")
            reference = parametre.valeur if parametre else "USD"
            devises = DeviseRepository(s).toutes()
            accumulateur = {}
            for ligne in TableauRepository(s).evolution(debut_iso, fin_iso):
                jour = date.fromisoformat(ligne["date"])
                if pas == "MOIS":
                    cle = jour.strftime("%Y-%m")
                elif pas == "SEMAINE":
                    cle = (jour - __import__("datetime").timedelta(days=jour.weekday())).isoformat()
                else:
                    cle = ligne["date"]
                montant = ligne["montant_mineur"]
                code = ligne["devise_code"]
                if code != reference:
                    try:
                        montant = convertir_montant(s, montant, code, reference).montant_cible_mineur
                    except ErreurMetier:
                        continue
                cle_type = (cle, ligne["type_operation"])
                accumulateur[cle_type] = accumulateur.get(cle_type, 0) + montant
            lignes = []
            for cle in sorted({k[0] for k in accumulateur}):
                revenus = accumulateur.get((cle, "REVENU"), 0)
                depenses = accumulateur.get((cle, "DEPENSE"), 0)
                lignes.append({
                    "periode": cle,
                    "revenus": {"montant": ecrire_montant(revenus, devises[reference].decimales), "devise": reference},
                    "depenses": {"montant": ecrire_montant(depenses, devises[reference].decimales), "devise": reference},
                    "montant": {"montant": ecrire_montant(revenus - depenses, devises[reference].decimales), "devise": reference},
                })
            total = sum(accumulateur.get((cle, "REVENU"), 0) - accumulateur.get((cle, "DEPENSE"), 0)
                        for cle in {k[0] for k in accumulateur})
            return Analyse(
                periode={"periode": choisie, "debut": debut_iso, "fin": fin_iso},
                lignes=lignes,
                total={"montant": ecrire_montant(total, devises[reference].decimales), "devise": reference},
            )
