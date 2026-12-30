"""Analyses des dépenses (ANA-01 à ANA-03 ; UC-052 à UC-054 ; EF-AN-001 à EF-AN-010).

Les montants sont agrégés par groupe et par devise d'origine, puis convertis dans la
devise de référence (EF-FX-009) : une ligne dont la conversion est impossible (taux
absent) porte des montants `null`, jamais un zéro trompeur (EF-FX-013). Les dépenses
sont nettes des remboursements (EF-RE-006), sauf le basculement explicite net=false
d'ANA-01. Les indicateurs comportementaux sont présentés comme des constats
justifiés, sans jugement automatique (EF-AN-010, décision D-AN-3/D-AN-4).
"""
from __future__ import annotations

import re
import unicodedata
from collections import Counter
from collections.abc import Callable
from datetime import date, datetime
from decimal import Decimal, ROUND_HALF_UP

from sqlalchemy.orm import Session

from app.core import periodes
from app.core.database import BaseDonnees
from app.core.errors import validation
from app.core.money import ecrire_montant
from app.repositories.analyses import AnalysesRepository
from app.repositories.parametres import ParametreRepository
from app.schemas.analyses import (
    AnalyseHabitudes,
    ComparaisonPeriodes,
    Constat,
    DepassementBudget,
    GroupeDepenseRepetitive,
    GroupePetitesDepenses,
    LigneComparaison,
)
from app.schemas.communs import Montant
from app.schemas.tableau import Analyse, LigneAnalyse, PeriodeSortie
from app.services import analyse_calculs as calc
from app.services.budgets import ServiceBudgets

GROUPES = ("CATEGORIE", "NATURE", "COMPTE", "MOIS")
GROUPES_COMPARAISON = ("CATEGORIE", "NATURE", "COMPTE")
REGLE_SIGNIFICATIVITE = (
    "Cumul significatif : au moins 3 petites dépenses et au moins 5 % "
    "des dépenses nettes de la période."
)
_SEUIL_RE = re.compile(r"^[0-9]+(\.[0-9]{1,4})?$", re.ASCII)


def normaliser_description(description: str | None) -> str:
    """Description comparable : sans accents, minuscules, ponctuation retirée (D-AN-3)."""
    if not description:
        return ""
    decomposee = unicodedata.normalize("NFD", description)
    sans_accents = "".join(c for c in decomposee if unicodedata.category(c) != "Mn")
    nettoyee = re.sub(r"[^a-z0-9]+", " ", sans_accents.lower())
    return " ".join(nettoyee.split())


class ServiceAnalyses:
    def __init__(self, db: BaseDonnees, horloge: Callable[[], datetime]) -> None:
        self.db = db
        self.horloge = horloge

    def _periode(
        self, s: Session, periode: str | None, debut: date | None, fin: date | None,
    ) -> tuple[str, str, str]:
        parametre = ParametreRepository(s).lire("periode_defaut")
        choisie = periodes.periode_choisie(periode, parametre.valeur if parametre else "MOIS_COURANT", debut, fin)
        premier, dernier = periodes.bornes(choisie, self.horloge().date(), debut, fin)
        return choisie, premier.isoformat(), dernier.isoformat()

    @staticmethod
    def _total_groupe(s: Session, par_devise: dict[str, int], reference: str) -> int | None:
        """Somme d'un groupe dans la devise de référence, `None` si un taux manque."""
        return calc.total_reference(s, par_devise, reference)

    def _lignes_analyse(
        self, s: Session, debut_iso: str, fin_iso: str, groupe: str, reference: str, devises: dict,
    ) -> tuple[list[LigneAnalyse], int | None]:
        """Lignes ANA-01 d'un groupe, avec part du total (EF-AN-001)."""
        brutes, total = calc.agrege_groupe(s, debut_iso, fin_iso, groupe, reference)
        lignes: list[LigneAnalyse] = []
        for row in brutes:
            montant = calc.montant_reference(row["valeur"], reference, devises)
            if groupe == "MOIS":
                libelle = row["cle"]
                lignes.append(LigneAnalyse(
                    groupe=groupe, libelle=libelle,
                    pourcentage=calc.pourcentage(row["valeur"], total),
                    periode=row["cle"], depenses=montant, montant=montant,
                ))
            else:
                lignes.append(LigneAnalyse(
                    groupe=groupe, libelle=row["libelle"],
                    pourcentage=calc.pourcentage(row["valeur"], total),
                    categorie_id=row["cle"] if groupe == "CATEGORIE" else None,
                    categorie=row["libelle"],
                    depenses=montant, montant=montant,
                ))
        return lignes, total

    def lignes_groupe(
        self, s: Session, debut: date, fin: date, groupe: str,
    ) -> tuple[list[LigneAnalyse], int | None]:
        """API interne pour les rapports : lignes d'un groupe et total converti."""
        reference, devises = calc.contexte(s)
        return self._lignes_analyse(
            s, debut.isoformat(), fin.isoformat(), groupe, reference, devises,
        )

    def depenses(
        self,
        periode: str | None,
        debut: date | None,
        fin: date | None,
        groupe: str | None,
        net: bool | None,
    ) -> Analyse:
        groupe = groupe or "CATEGORIE"
        if groupe not in GROUPES:
            raise validation("Groupement inconnu.", "groupe")
        net = True if net is None else net
        with self.db.lecture() as s:
            choisie, debut_iso, fin_iso = self._periode(s, periode, debut, fin)
            reference, devises = calc.contexte(s)
            if net is False:
                # Basculement explicite d'ANA-01 : montants bruts, jamais par défaut.
                return self._depenses_brutes(s, choisie, debut_iso, fin_iso, groupe, reference, devises)
            lignes, total = self._lignes_analyse(s, debut_iso, fin_iso, groupe, reference, devises)
            return Analyse(
                periode=PeriodeSortie(periode=choisie, debut=debut_iso, fin=fin_iso),
                lignes=lignes,
                total=calc.montant_reference(total, reference, devises),
            )

    def _depenses_brutes(
        self, s: Session, choisie: str, debut_iso: str, fin_iso: str,
        groupe: str, reference: str, devises: dict,
    ) -> Analyse:
        depot = AnalysesRepository(s)
        if groupe == "CATEGORIE":
            brutes = depot.par_categorie(debut_iso, fin_iso, False)
        elif groupe == "NATURE":
            brutes = depot.par_nature(debut_iso, fin_iso, False)
        elif groupe == "COMPTE":
            brutes = depot.par_compte(debut_iso, fin_iso, False)
        else:
            brutes = depot.par_mois(debut_iso, fin_iso, False)
        accumulateur: dict = {}
        libelles: dict = {}
        for ligne in brutes:
            cle = ligne["cle"]
            libelles[cle] = ligne["libelle"]
            par_devise = accumulateur.setdefault(cle, {})
            par_devise[ligne["devise_code"]] = par_devise.get(ligne["devise_code"], 0) + int(ligne["montant_mineur"])
        construites: list[tuple[int | None, str, dict]] = []
        total = 0
        total_complet = True
        for cle, par_devise in accumulateur.items():
            valeur = calc.total_reference(s, par_devise, reference)
            montant_obj = calc.montant_reference(valeur, reference, devises)
            if valeur is None:
                total_complet = False
            else:
                total += valeur
            libelle_tri = cle if cle is not None else ""
            if groupe in ("CATEGORIE", "NATURE", "COMPTE"):
                libelle_tri = str(libelles[cle] or "")
            construites.append((valeur, libelle_tri, {
                "groupe": groupe,
                "libelle": libelles[cle] if groupe in ("CATEGORIE", "NATURE", "COMPTE") else cle,
                "categorie_id": cle if groupe == "CATEGORIE" else None,
                "categorie": libelles[cle] if groupe in ("CATEGORIE", "NATURE", "COMPTE") else None,
                "periode": cle if groupe == "MOIS" else None,
                "revenus": None,
                "depenses": montant_obj.model_dump() if montant_obj else None,
                "montant": montant_obj.model_dump() if montant_obj else None,
            }))
        construites.sort(key=lambda e: (e[0] is None, -(e[0] if e[0] is not None else 0), e[1]))
        lignes: list[LigneAnalyse] = []
        total_ref = total if total_complet else None
        for valeur, _tri, ligne_brute in construites:
            ligne_brute["pourcentage"] = calc.pourcentage(valeur, total_ref)
            lignes.append(LigneAnalyse(**ligne_brute))
        return Analyse(
            periode=PeriodeSortie(periode=choisie, debut=debut_iso, fin=fin_iso),
            lignes=lignes,
            total=calc.montant_reference(total_ref, reference, devises),
        )

    # ---------- ANA-02 : habitudes ----------

    def _seuil(
        self, s: Session, valeur: str | None, reference: str, devises: dict,
    ) -> tuple[Decimal, Montant]:
        if valeur is None:
            parametre = ParametreRepository(s).lire("seuil_petite_depense")
            valeur = parametre.valeur if parametre is not None else "5.00"
        if not _SEUIL_RE.match(valeur):
            raise validation("Seuil attendu : un montant décimal positif, par exemple \"5.00\".", "seuil_petite_depense")
        seuil = Decimal(valeur)
        if seuil <= 0:
            raise validation("Le seuil doit être strictement positif.", "seuil_petite_depense")
        decimales = devises[reference].decimales
        echelle = Decimal(10) ** decimales
        echelle_seuil = seuil * echelle
        if echelle_seuil == echelle_seuil.to_integral_value():
            texte = ecrire_montant(int(echelle_seuil), decimales)
        else:
            texte = format(seuil.normalize(), "f")
        return seuil, Montant(montant=texte, devise=reference)

    @staticmethod
    def _significatif(nombre: int, total_mineur: int | None, total_depenses: int | None) -> bool | None:
        if total_mineur is None or total_depenses is None or total_depenses <= 0:
            return None
        return nombre >= 3 and total_mineur * 100 >= 5 * total_depenses

    def habitudes(
        self,
        periode: str | None,
        debut: date | None,
        fin: date | None,
        seuil_petite_depense: str | None,
    ) -> AnalyseHabitudes:
        with self.db.lecture() as s:
            choisie, debut_iso, fin_iso = self._periode(s, periode, debut, fin)
            reference, devises = calc.contexte(s)
            seuil, seuil_montant = self._seuil(s, seuil_petite_depense, reference, devises)
            decimales = devises[reference].decimales
            details = AnalysesRepository(s).depenses_detaillees(debut_iso, fin_iso)

            non_converties = 0
            total_depenses: int | None = 0
            petites_par_categorie: dict[int, dict] = {}
            non_converties_par_categorie: Counter[int] = Counter()
            groupes_repetitifs: dict[tuple[int, str], list[dict]] = {}
            groupes_incomplets: set[tuple[int, str]] = set()
            nombre_petites = 0
            total_petites: int = 0

            for ligne in details:
                categorie_id = int(ligne["categorie_id"])
                converti = calc.convertir_ou_none(
                    s, int(ligne["net_mineur"]), ligne["devise_code"], reference,
                )
                cle_repetitive = (categorie_id, normaliser_description(ligne["description"]))
                if converti is None:
                    non_converties += 1
                    non_converties_par_categorie[categorie_id] += 1
                    total_depenses = None
                    if cle_repetitive[1]:
                        groupes_incomplets.add(cle_repetitive)
                    continue
                if total_depenses is not None:
                    total_depenses += converti
                majeur = Decimal(converti) / (Decimal(10) ** decimales)
                if majeur <= seuil:
                    nombre_petites += 1
                    total_petites += converti
                    groupe = petites_par_categorie.setdefault(categorie_id, {
                        "categorie": ligne["categorie"], "nombre": 0, "total": 0,
                    })
                    groupe["nombre"] += 1
                    groupe["total"] += converti
                if cle_repetitive[1]:
                    groupes_repetitifs.setdefault(cle_repetitive, []).append({
                        "date": ligne["date"], "valeur": converti, "categorie": ligne["categorie"],
                    })

            petites: list[GroupePetitesDepenses] = []
            for categorie_id, groupe in petites_par_categorie.items():
                incomplet = non_converties_par_categorie.get(categorie_id, 0) > 0
                total_groupe = None if incomplet else groupe["total"]
                petites.append(GroupePetitesDepenses(
                    categorie_id=categorie_id,
                    categorie=groupe["categorie"],
                    nombre=groupe["nombre"],
                    montant_total=calc.montant_reference(total_groupe, reference, devises),
                    pourcentage_total=calc.pourcentage(total_groupe, total_depenses),
                    significatif=self._significatif(groupe["nombre"], total_groupe, total_depenses),
                ))
            # Tri par montant décroissant : on repart des valeurs internes.
            ordre = sorted(
                petites_par_categorie.items(),
                key=lambda item: (
                    non_converties_par_categorie.get(item[0], 0) > 0,
                    -item[1]["total"],
                    item[1]["categorie"],
                ),
            )
            rang = {cid: i for i, (cid, _g) in enumerate(ordre)}
            petites.sort(key=lambda g: rang[g.categorie_id])

            repetitives: list[GroupeDepenseRepetitive] = []
            for (categorie_id, description), occurrences in groupes_repetitifs.items():
                if (categorie_id, description) in groupes_incomplets:
                    continue
                if len(occurrences) < 3:
                    continue
                valeurs = [int(o["valeur"]) for o in occurrences]
                if not calc.dans_vingt_pct(valeurs):
                    continue
                dates = sorted(o["date"] for o in occurrences)
                total_rep = sum(valeurs)
                moyen = int((Decimal(total_rep) / Decimal(len(valeurs))).quantize(
                    Decimal("1"), rounding=ROUND_HALF_UP))
                ecart = None
                if len(dates) > 1:
                    premier = date.fromisoformat(dates[0])
                    dernier = date.fromisoformat(dates[-1])
                    ecart_dec = (Decimal((dernier - premier).days) / Decimal(len(dates) - 1)).quantize(
                        Decimal("0.1"), rounding=ROUND_HALF_UP)
                    ecart = format(ecart_dec, "f")
                repetitives.append(GroupeDepenseRepetitive(
                    categorie_id=categorie_id,
                    categorie=occurrences[0]["categorie"],
                    description=description,
                    nombre=len(occurrences),
                    montant_total=calc.montant_reference(total_rep, reference, devises),
                    montant_moyen=calc.montant_reference(moyen, reference, devises),
                    ecart_moyen_jours=ecart,
                    premiere_date=dates[0],
                    derniere_date=dates[-1],
                ))
            repetitives.sort(key=lambda g: (-g.nombre, g.description))

            total_petites_montant = None if total_depenses is None else calc.montant_reference(
                total_petites, reference, devises)
            cumul = self._significatif(nombre_petites, total_petites if total_depenses is not None else None, total_depenses)

            constats: list[Constat] = []
            if cumul is True:
                pct = calc.pourcentage(total_petites, total_depenses)
                constats.append(Constat(
                    code="PETITES_DEPENSES",
                    libelle="Petites dépenses",
                    justification=(
                        f"{nombre_petites} dépenses d'au plus {calc.formater(seuil_montant)} totalisent "
                        f"{calc.formater(total_petites_montant)} ({pct} % des dépenses nettes de la période)."
                    ),
                    montant=total_petites_montant,
                    pourcentage=pct,
                ))
            for groupe in petites:
                if groupe.significatif is True:
                    constats.append(Constat(
                        code="PETITES_DEPENSES",
                        libelle=f"Petites dépenses — {groupe.categorie}",
                        justification=(
                            f"{groupe.nombre} petites dépenses dans {groupe.categorie} totalisent "
                            f"{calc.formater(groupe.montant_total)} ({groupe.pourcentage_total} % des dépenses "
                            f"nettes de la période)."
                        ),
                        montant=groupe.montant_total,
                        pourcentage=groupe.pourcentage_total,
                    ))
            for groupe in repetitives:
                intervalle = (
                    f"environ tous les {groupe.ecart_moyen_jours} jours"
                    if groupe.ecart_moyen_jours else "sur la période"
                )
                constats.append(Constat(
                    code="DEPENSE_REPETITIVE",
                    libelle=f"Dépenses répétitives — {groupe.categorie}",
                    justification=(
                        f"{groupe.nombre} dépenses « {groupe.description} » dans {groupe.categorie} "
                        f"totalisent {calc.formater(groupe.montant_total)} ({intervalle})."
                    ),
                    montant=groupe.montant_total,
                ))
            if non_converties:
                constats.append(Constat(
                    code="CONVERSION_MANQUANTE",
                    libelle="Conversion indisponible",
                    justification=(
                        f"{non_converties} dépense(s) n'ont pas pu être converties faute de taux de change applicable : "
                        "les totaux sont indisponibles plutôt qu'approximés."
                    ),
                ))

            return AnalyseHabitudes(
                periode=PeriodeSortie(periode=choisie, debut=debut_iso, fin=fin_iso),
                seuil_utilise=seuil_montant,
                regle_significativite=REGLE_SIGNIFICATIVITE,
                total_depenses=calc.montant_reference(total_depenses, reference, devises),
                nombre_petites_depenses=nombre_petites,
                total_petites_depenses=total_petites_montant,
                cumul_significatif=cumul,
                petites_depenses=petites,
                depenses_repetitives=repetitives,
                non_converties=non_converties,
                constats=constats,
            )

    # ---------- ANA-03 : comparaison ----------

    def comparer(
        self,
        debut_a: date,
        fin_a: date,
        debut_b: date,
        fin_b: date,
        groupe: str | None,
    ) -> ComparaisonPeriodes:
        groupe = groupe or "CATEGORIE"
        if groupe not in GROUPES_COMPARAISON:
            raise validation("Groupement inconnu.", "groupe")
        if debut_a > fin_a:
            raise validation("La date de début A doit précéder sa fin.", "debut_a")
        if debut_b > fin_b:
            raise validation("La date de début B doit précéder sa fin.", "debut_b")
        with self.db.lecture() as s:
            reference, devises = calc.contexte(s)
            lignes_a, total_a = calc.agrege_groupe(s, debut_a.isoformat(), fin_a.isoformat(), groupe, reference)
            lignes_b, total_b = calc.agrege_groupe(s, debut_b.isoformat(), fin_b.isoformat(), groupe, reference)
            map_a = {self._cle_groupe(groupe, row): row for row in lignes_a}
            map_b = {self._cle_groupe(groupe, row): row for row in lignes_b}
            cles = list(map_a) + [k for k in map_b if k not in map_a]

            service_budgets = ServiceBudgets(self.db, self.horloge)
            _rap_b, depassements_b = calc.budgets_periode(s, service_budgets, debut_b, fin_b, devises)
            _rap_a, depassements_a = calc.budgets_periode(s, service_budgets, debut_a, fin_a, devises)
            calc.marquer_recurrents(depassements_b, depassements_a)
            depassement_par_categorie: dict[int, DepassementBudget] = {}
            for depassement in depassements_b:
                if depassement.categorie_id is not None:
                    depassement_par_categorie.setdefault(depassement.categorie_id, depassement)

            construites: list[LigneComparaison] = []
            variations: dict = {}
            for cle in cles:
                row_a = map_a.get(cle)
                row_b = map_b.get(cle)
                libelle = (row_b or row_a)["libelle"] if (row_b or row_a) else str(cle)
                valeur_a = 0 if row_a is None else row_a["valeur"]
                valeur_b = 0 if row_b is None else row_b["valeur"]
                if valeur_a is None or valeur_b is None:
                    variation = None
                    classe = "INDETERMINE"
                else:
                    variation = valeur_b - valeur_a
                    classe = "HAUSSE" if variation > 0 else ("BAISSE" if variation < 0 else "STABLE")
                categorie_id = cle if groupe == "CATEGORIE" else None
                ligne = LigneComparaison(
                    categorie_id=categorie_id,
                    libelle=str(libelle),
                    montant_a=calc.montant_reference(valeur_a, reference, devises),
                    montant_b=calc.montant_reference(valeur_b, reference, devises),
                    variation=calc.montant_reference(variation, reference, devises),
                    variation_pct=calc.variation_pct(valeur_a, valeur_b),
                    classe=classe,
                    classement=None,
                    plus_forte_hausse=False,
                    depassement=depassement_par_categorie.get(categorie_id) if categorie_id is not None else None,
                )
                construites.append(ligne)
                variations[id(ligne)] = variation

            # Classement par montant B décroissant (EF-AN-003), non convertis en dernier.
            def valeur_b_mineur(ligne: LigneComparaison) -> int | None:
                return None if ligne.montant_b is None else self._mineur_depuis_montant(ligne.montant_b, reference, devises)

            classees = sorted(
                [l for l in construites if valeur_b_mineur(l) is not None],
                key=lambda l: (-(valeur_b_mineur(l) or 0), l.libelle),
            )
            for rang, ligne in enumerate(classees, start=1):
                ligne.classement = rang
            construites.sort(key=lambda l: (l.classement is None, l.classement or 0, l.libelle))

            candidates = [
                l for l in construites
                if variations[id(l)] is not None and variations[id(l)] > 0
            ]
            plus_forte: LigneComparaison | None = None
            if candidates:
                plus_forte = sorted(candidates, key=lambda l: (-variations[id(l)], l.libelle))[0]
                plus_forte.plus_forte_hausse = True
            nombre_hausse = sum(1 for l in construites if l.classe == "HAUSSE")
            variation_totale = None if total_a is None or total_b is None else total_b - total_a

            ventilation_b = calc.ventilation(s, debut_b.isoformat(), fin_b.isoformat(), reference, devises)
            constats: list[Constat] = []
            if plus_forte is not None:
                constats.append(Constat(
                    code="PLUS_FORTE_HAUSSE",
                    libelle=f"Plus forte hausse — {plus_forte.libelle}",
                    justification=(
                        f"{plus_forte.libelle} passe de {calc.formater(plus_forte.montant_a)} à "
                        f"{calc.formater(plus_forte.montant_b)}, soit {calc.formater(plus_forte.variation)} "
                        f"de plus ({plus_forte.variation_pct} %)."
                    ),
                    montant=plus_forte.variation,
                    pourcentage=plus_forte.variation_pct,
                ))
            for depassement in depassements_b:
                constats.append(calc.constat_depassement(depassement))
            if ventilation_b.indicateur_non_planifiees_calcule and ventilation_b.depenses_non_planifiees is not None:
                constats.append(Constat(
                    code="DEPENSES_NON_PLANIFIEES",
                    libelle="Dépenses non planifiées",
                    justification=(
                        f"Dont {calc.formater(ventilation_b.depenses_non_planifiees)} de dépenses réelles "
                        "ne sont ni liées à une prévision ni couvertes par un budget de la période ; "
                        "elles ne sont pas automatiquement jugées inutiles."
                    ),
                    montant=ventilation_b.depenses_non_planifiees,
                ))

            return ComparaisonPeriodes(
                periode_a=PeriodeSortie(periode="PERSONNALISEE", debut=debut_a.isoformat(), fin=fin_a.isoformat()),
                periode_b=PeriodeSortie(periode="PERSONNALISEE", debut=debut_b.isoformat(), fin=fin_b.isoformat()),
                groupe=groupe,  # type: ignore[arg-type]
                lignes=construites,
                total_a=calc.montant_reference(total_a, reference, devises),
                total_b=calc.montant_reference(total_b, reference, devises),
                variation=calc.montant_reference(variation_totale, reference, devises),
                variation_pct=calc.variation_pct(total_a, total_b),
                plus_forte_hausse=plus_forte,
                nombre_en_hausse=nombre_hausse,
                ventilation=ventilation_b,
                depassements=depassements_b,
                constats=constats,
            )

    @staticmethod
    def _cle_groupe(groupe: str, row: dict):
        # Clé stable du groupe : identifiant de catégorie/compte, libellé de nature.
        return row["cle"]

    @staticmethod
    def _mineur_depuis_montant(montant, reference: str, devises: dict) -> int | None:
        decimale = Decimal(montant.montant)
        echelle = Decimal(10) ** devises[reference].decimales
        valeur = decimale * echelle
        return int(valeur) if valeur == valeur.to_integral_value() else int(valeur.to_integral_value(rounding=ROUND_HALF_UP))
