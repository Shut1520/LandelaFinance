"""Calculs partagés des analyses et des rapports (ANA-02, ANA-03, RAP-01, RAP-02).

Toutes les sommes sont converties dans la devise de référence avec le taux
courant, comme ANA-01 et le tableau de bord (INC-21 différé) : une conversion
impossible donne `None`, jamais un zéro trompeur (EF-FX-013). Les pourcentages
sont des textes décimaux à deux décimales, `None` quand la base est nulle.
"""
from __future__ import annotations

from collections.abc import Callable
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from fractions import Fraction

from sqlalchemy.orm import Session

from app.core.errors import ErreurMetier, validation
from app.core.money import ecrire_montant
from app.repositories.analyses import AnalysesRepository
from app.repositories.budgets import BudgetsRepository
from app.repositories.parametres import DeviseRepository, ParametreRepository
from app.schemas.analyses import (
    BudgetRapport,
    Constat,
    DepassementBudget,
    LigneBudgetRapport,
    VentilationDepenses,
)
from app.schemas.communs import Montant
from app.services.taux import convertir_montant


def contexte(s: Session) -> tuple[str, dict]:
    """Devise de référence active et référentiel des devises."""
    devises = DeviseRepository(s).toutes()
    parametre = ParametreRepository(s).lire("devise_reference")
    reference = parametre.valeur if parametre else "USD"
    if reference not in devises or not devises[reference].active:
        raise validation("Devise de référence inconnue ou inactive.", "devise_reference")
    return reference, devises


def convertir_ou_none(s: Session, mineur: int, code: str, reference: str) -> int | None:
    """Montant converti dans la référence, `None` si le taux manque."""
    if code == reference:
        return mineur
    try:
        return convertir_montant(s, mineur, code, reference).montant_cible_mineur
    except ErreurMetier as erreur:
        if erreur.code == "TAUX_NON_INITIALISE":
            return None
        raise


def total_reference(s: Session, par_devise: dict[str, int], reference: str) -> int | None:
    """Somme convertie d'un agrégat par devise, `None` si un taux manque."""
    total = 0
    for code, mineur in par_devise.items():
        converti = convertir_ou_none(s, mineur, code, reference)
        if converti is None:
            return None
        total += converti
    return total


def montant_reference(valeur: int | None, reference: str, devises: dict) -> Montant | None:
    if valeur is None:
        return None
    return Montant(montant=ecrire_montant(valeur, devises[reference].decimales), devise=reference)


def montant_devise(valeur: int, code: str, devises: dict) -> Montant:
    return Montant(montant=ecrire_montant(valeur, devises[code].decimales), devise=code)


def pourcentage(valeur: int | None, total: int | None) -> str | None:
    """Part en pourcentage à deux décimales ; `None` si la base est indisponible ou nulle."""
    if valeur is None or total is None or total <= 0:
        return None
    pct = (Decimal(valeur) * Decimal(100) / Decimal(total)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return format(pct, "f")


def variation_pct(a: int | None, b: int | None) -> str | None:
    if a is None or b is None or a == 0:
        return None
    pct = (Decimal(b - a) * Decimal(100) / Decimal(a)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return format(pct, "f")


def formater(montant: Montant | None) -> str:
    return "indisponible" if montant is None else f"{montant.montant} {montant.devise}"


def agrege_groupe(
    s: Session, debut: str, fin: str, groupe: str, reference: str,
) -> tuple[list[dict], int | None]:
    """Dépenses nettes par groupe, converties dans la devise de référence.

    Renvoie les lignes {cle, libelle, valeur} triées par montant décroissant
    (non converties en dernier) et le total converti (`None` si incomplet).
    """
    depot = AnalysesRepository(s)
    if groupe == "CATEGORIE":
        brutes = depot.par_categorie(debut, fin, True)
    elif groupe == "NATURE":
        brutes = depot.par_nature(debut, fin, True)
    elif groupe == "COMPTE":
        brutes = depot.par_compte(debut, fin, True)
    elif groupe == "MOIS":
        brutes = depot.par_mois(debut, fin, True)
    else:  # pragma: no cover - groupe validé par l'appelant
        raise validation("Groupement inconnu.", "groupe")

    accumulateur: dict = {}
    libelles: dict = {}
    for ligne in brutes:
        cle = ligne["cle"]
        libelles[cle] = ligne["libelle"]
        par_devise = accumulateur.setdefault(cle, {})
        par_devise[ligne["devise_code"]] = par_devise.get(ligne["devise_code"], 0) + int(ligne["montant_mineur"])

    lignes: list[dict] = []
    total = 0
    complet = True
    for cle, par_devise in accumulateur.items():
        valeur = total_reference(s, par_devise, reference)
        if valeur is None:
            complet = False
        else:
            total += valeur
        lignes.append({"cle": cle, "libelle": libelles[cle], "valeur": valeur})
    lignes.sort(key=lambda e: (e["valeur"] is None, -(e["valeur"] or 0), str(e["libelle"] or e["cle"] or "")))
    return lignes, (total if complet else None)


def ventilation(
    s: Session, debut: str, fin: str, reference: str, devises: dict,
) -> VentilationDepenses:
    """Répartition réelles / planifiées / non planifiées / prévisionnelles (EF-AN-009)."""
    depot = AnalysesRepository(s)
    budgets_repo = BudgetsRepository(s)
    categories_budgedes = budgets_repo.categories_budgedes(debut, fin)
    budgets = budgets_repo.chevauchant(debut, fin)
    details = depot.depenses_detaillees(debut, fin)
    previsions = depot.previsions_periode(debut, fin)

    reelles: int | None = 0
    planifiees: int | None = 0
    non_planifiees: int | None = 0
    liee_une_prevision = False
    for ligne in details:
        converti = convertir_ou_none(s, int(ligne["net_mineur"]), ligne["devise_code"], reference)
        if ligne["prevision_id"] is not None:
            liee_une_prevision = True
        if converti is None:
            reelles = planifiees = non_planifiees = None
            continue
        est_planifiee = ligne["prevision_id"] is not None or int(ligne["categorie_id"]) in categories_budgedes
        if reelles is not None:
            reelles += converti
        if est_planifiee:
            if planifiees is not None:
                planifiees += converti
        elif non_planifiees is not None:
            non_planifiees += converti

    calcule = bool(budgets) or bool(previsions) or liee_une_prevision
    if not calcule:
        non_planifiees = None

    previsionnelles: int | None = 0
    for prevision in previsions:
        restant = int(prevision["montant_mineur"]) - int(prevision["montant_paye_mineur"])
        if restant <= 0:
            continue
        converti = convertir_ou_none(s, restant, prevision["devise_code"], reference)
        if converti is None or previsionnelles is None:
            previsionnelles = None
            continue
        previsionnelles += converti

    if not calcule:
        justification = (
            "Aucun budget applicable ni aucune prévision sur la période : "
            "les dépenses non planifiées ne sont pas calculées (CA-AN-03)."
        )
    else:
        justification = (
            "Une dépense est planifiée si elle est liée à une prévision ou si sa catégorie "
            "a une limite dans un budget de la période ; sinon elle est non planifiée. "
            "Les prévisionnelles sont le restant à payer des prévisions non réalisées."
        )
    return VentilationDepenses(
        depenses_reelles=montant_reference(reelles, reference, devises),
        depenses_planifiees=montant_reference(planifiees, reference, devises),
        depenses_non_planifiees=montant_reference(non_planifiees, reference, devises),
        depenses_previsionnelles=montant_reference(previsionnelles, reference, devises),
        indicateur_non_planifiees_calcule=calcule,
        justification=justification,
    )


def _pct_budget(depense: int, limite: int) -> str:
    if limite <= 0:
        return "0.00"
    return format(
        (Decimal(depense) * Decimal(100) / Decimal(limite)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP),
        "f",
    )


def budgets_periode(
    s: Session,
    service_budgets,
    debut: date,
    fin: date,
    devises: dict,
) -> tuple[list[BudgetRapport], list[DepassementBudget]]:
    """Budgets applicables à la période et leurs dépassements, dans leur devise.

    La consommation réutilise le calcul de l'écran Budgets (même devise que le
    budget uniquement, limite multi-devises consignée en INC-35).
    """
    depot = BudgetsRepository(s)
    rapports: list[BudgetRapport] = []
    depassements: list[DepassementBudget] = []
    for budget in depot.chevauchant(debut.isoformat(), fin.isoformat()):
        calcul = service_budgets._suivi_periode(s, budget, debut, fin)
        code = budget["devise_code"]
        limite = calcul["limite_mineur"]
        depense = calcul["depense_mineur"]
        depassement = depense - limite if depense > limite else None
        lignes: list[LigneBudgetRapport] = []
        for ligne_categorie in calcul["par_categorie"]:
            limite_cat = ligne_categorie["limite_mineur"]
            depense_cat = ligne_categorie["depense_mineur"]
            dep_cat = depense_cat - limite_cat if depense_cat > limite_cat else None
            lignes.append(LigneBudgetRapport(
                categorie_id=ligne_categorie["categorie_id"],
                categorie=ligne_categorie["categorie"],
                limite=montant_devise(limite_cat, code, devises),
                depense=montant_devise(depense_cat, code, devises),
                reste=montant_devise(max(0, limite_cat - depense_cat), code, devises),
                consommation_pct=_pct_budget(depense_cat, limite_cat),
                depassement=None if dep_cat is None else montant_devise(dep_cat, code, devises),
            ))
            if dep_cat is not None:
                depassements.append(DepassementBudget(
                    budget_id=int(budget["id"]),
                    budget_libelle=budget["libelle"],
                    categorie_id=ligne_categorie["categorie_id"],
                    categorie=ligne_categorie["categorie"],
                    limite=montant_devise(limite_cat, code, devises),
                    depense=montant_devise(depense_cat, code, devises),
                    depassement=montant_devise(dep_cat, code, devises),
                    recurrent=False,
                ))
        if budget["portee"] == "GLOBAL" and depassement is not None:
            depassements.append(DepassementBudget(
                budget_id=int(budget["id"]),
                budget_libelle=budget["libelle"],
                categorie_id=None,
                categorie=None,
                limite=montant_devise(limite, code, devises),
                depense=montant_devise(depense, code, devises),
                depassement=montant_devise(depassement, code, devises),
                recurrent=False,
            ))
        rapports.append(BudgetRapport(
            budget_id=int(budget["id"]),
            libelle=budget["libelle"],
            portee=budget["portee"],
            devise=code,
            periode_debut=budget["periode_debut"],
            periode_fin=budget["periode_fin"],
            limite=montant_devise(limite, code, devises),
            depense=montant_devise(depense, code, devises),
            reste=montant_devise(max(0, limite - depense), code, devises),
            consommation_pct=_pct_budget(depense, limite),
            depassement=None if depassement is None else montant_devise(depassement, code, devises),
            par_categorie=lignes,
        ))
    return rapports, depassements


def marquer_recurrents(
    depassements_b: list[DepassementBudget], depassements_a: list[DepassementBudget],
) -> list[DepassementBudget]:
    """Un dépassement est récurrent si la même catégorie dépassait déjà en période A."""
    categories_a = {d.categorie_id for d in depassements_a if d.categorie_id is not None}
    for depassement in depassements_b:
        if depassement.categorie_id is not None and depassement.categorie_id in categories_a:
            depassement.recurrent = True
    return depassements_b


def constat_depassement(depassement: DepassementBudget) -> Constat:
    if depassement.categorie:
        sujet = f"La catégorie {depassement.categorie}"
    else:
        sujet = f"Le budget {depassement.budget_libelle}"
    justification = (
        f"{sujet} atteint {formater(depassement.depense)} pour une limite de "
        f"{formater(depassement.limite)}, soit un dépassement de {formater(depassement.depassement)}."
    )
    if depassement.recurrent:
        justification += " Le même dépassement existait sur la période précédente."
    return Constat(
        code="DEPASSEMENT_BUDGET",
        libelle="Dépassement de budget",
        justification=justification,
        montant=depassement.depassement,
    )


def mediane_fraction(valeurs: list[int]) -> Fraction:
    triees = sorted(valeurs)
    milieu = len(triees) // 2
    if len(triees) % 2:
        return Fraction(triees[milieu])
    return Fraction(triees[milieu - 1] + triees[milieu], 2)


def dans_vingt_pct(valeurs: list[int]) -> bool:
    """Tous les montants à moins de 20 % de la médiane (règle D-AN-3)."""
    if not valeurs:
        return False
    med = mediane_fraction(valeurs)
    if med <= 0:
        return False
    return all(Fraction(4, 5) * med <= v <= Fraction(6, 5) * med for v in valeurs)


def borne_mois(annee: int, mois: int) -> tuple[date, date]:
    from calendar import monthrange

    debut = date(annee, mois, 1)
    fin = date(annee, mois, monthrange(annee, mois)[1])
    return debut, fin


def mois_precedent(annee: int, mois: int) -> tuple[int, int]:
    return (annee - 1, 12) if mois == 1 else (annee, mois - 1)


def fabriquer_service_budgets(db, horloge: Callable) -> object:
    """Instance de ServiceBudgets pour réutiliser `_suivi_periode` dans la même session."""
    from app.services.budgets import ServiceBudgets

    return ServiceBudgets(db, horloge)
