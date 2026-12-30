"""Rapports (RAP-01, RAP-02 ; UC-055, UC-056 ; EF-RA-001, EF-RA-002).

Les chiffres des rapports sont ceux du tableau de bord pour la même période
(CA-RA-01) : mêmes requêtes de revenus, dépenses nettes et épargne nette, même
conversion dans la devise de référence. Un montant non convertible est `null`.
"""
from __future__ import annotations

import re
from collections.abc import Callable
from datetime import date, datetime
from decimal import Decimal, ROUND_HALF_UP

from sqlalchemy.orm import Session

from app.core.database import BaseDonnees
from app.core.errors import validation
from app.repositories.epargne import EpargneRepository
from app.repositories.tableau import TableauRepository
from app.schemas.analyses import (
    ComparaisonTotaux,
    Constat,
    RapportMensuel,
    SyntheseAnnuelle,
    SyntheseMois,
    TotauxRapport,
)
from app.schemas.tableau import PeriodeSortie
from app.services import analyse_calculs as calc
from app.services.analyses import ServiceAnalyses

MOIS_RE = re.compile(r"^[0-9]{4}-(0[1-9]|1[0-2])$", re.ASCII)


def _taux_epargne(epargne: int | None, revenus: int | None) -> str | None:
    if epargne is None or revenus is None or revenus <= 0:
        return None
    pct = (Decimal(epargne) * Decimal(100) / Decimal(revenus)).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP)
    return format(pct, "f")


class ServiceRapports:
    def __init__(self, db: BaseDonnees, horloge: Callable[[], datetime]) -> None:
        self.db = db
        self.horloge = horloge
        self.analyses = ServiceAnalyses(db, horloge)

    def _totaux(self, s: Session, debut: date, fin: date, reference: str) -> dict:
        """Revenus, dépenses nettes et épargne d'une période, comme le tableau de bord."""
        tableau = TableauRepository(s)
        debut_iso, fin_iso = debut.isoformat(), fin.isoformat()
        revenus = calc.total_reference(s, dict(tableau.revenus(debut_iso, fin_iso)), reference)
        depenses = calc.total_reference(s, dict(tableau.depenses(debut_iso, fin_iso)), reference)
        epargne = calc.total_reference(
            s, dict(EpargneRepository(s).epargne(debut_iso, fin_iso)), reference,
        )
        return {"revenus": revenus, "depenses": depenses, "epargne": epargne}

    def _comparaison_totaux(
        self, s: Session, debut_a: date, fin_a: date, debut_b: date, fin_b: date,
        reference: str, devises: dict,
    ) -> ComparaisonTotaux:
        totaux_a = self._totaux(s, debut_a, fin_a, reference)
        totaux_b = self._totaux(s, debut_b, fin_b, reference)
        lignes_a, _ta = calc.agrege_groupe(s, debut_a.isoformat(), fin_a.isoformat(), "CATEGORIE", reference)
        lignes_b, _tb = calc.agrege_groupe(s, debut_b.isoformat(), fin_b.isoformat(), "CATEGORIE", reference)
        map_a = {row["cle"]: row for row in lignes_a}
        map_b = {row["cle"]: row for row in lignes_b}
        from app.schemas.analyses import LigneComparaison

        lignes: list[LigneComparaison] = []
        for cle in list(map_a) + [k for k in map_b if k not in map_a]:
            row_a = map_a.get(cle)
            row_b = map_b.get(cle)
            valeur_a = 0 if row_a is None else row_a["valeur"]
            valeur_b = 0 if row_b is None else row_b["valeur"]
            if valeur_a is None or valeur_b is None:
                variation = None
                classe = "INDETERMINE"
            else:
                variation = valeur_b - valeur_a
                classe = "HAUSSE" if variation > 0 else ("BAISSE" if variation < 0 else "STABLE")
            lignes.append(LigneComparaison(
                categorie_id=cle,
                libelle=str((row_b or row_a)["libelle"]),
                montant_a=calc.montant_reference(valeur_a, reference, devises),
                montant_b=calc.montant_reference(valeur_b, reference, devises),
                variation=calc.montant_reference(variation, reference, devises),
                variation_pct=calc.variation_pct(valeur_a, valeur_b),
                classe=classe,
                classement=None,
                plus_forte_hausse=False,
                depassement=None,
            ))
        valeurs_b = {
            l.libelle: ServiceAnalyses._mineur_depuis_montant(l.montant_b, reference, devises)
            if l.montant_b is not None else None
            for l in lignes
        }
        classees = sorted(
            [l for l in lignes if valeurs_b[l.libelle] is not None],
            key=lambda l: (-(valeurs_b[l.libelle] or 0), l.libelle),
        )
        for rang, ligne in enumerate(classees, start=1):
            ligne.classement = rang
        lignes.sort(key=lambda l: (l.classement is None, l.classement or 0, l.libelle))

        constats: list[Constat] = []
        hausses = [l for l in lignes if l.variation is not None and l.classe == "HAUSSE"]
        if hausses:
            # La plus forte hausse se compare en valeur absolue de la variation.
            plus_forte = max(
                hausses,
                key=lambda l: (
                    ServiceAnalyses._mineur_depuis_montant(l.variation, reference, devises)
                    if l.variation is not None else 0
                ),
            )
            plus_forte.plus_forte_hausse = True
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

        def variation(cle: str) -> int | None:
            a, b = totaux_a[cle], totaux_b[cle]
            return None if a is None or b is None else b - a

        return ComparaisonTotaux(
            periode_a=PeriodeSortie(periode="PERSONNALISEE", debut=debut_a.isoformat(), fin=fin_a.isoformat()),
            periode_b=PeriodeSortie(periode="PERSONNALISEE", debut=debut_b.isoformat(), fin=fin_b.isoformat()),
            revenus_a=calc.montant_reference(totaux_a["revenus"], reference, devises),
            revenus_b=calc.montant_reference(totaux_b["revenus"], reference, devises),
            variation_revenus=calc.montant_reference(variation("revenus"), reference, devises),
            variation_revenus_pct=calc.variation_pct(totaux_a["revenus"], totaux_b["revenus"]),
            depenses_a=calc.montant_reference(totaux_a["depenses"], reference, devises),
            depenses_b=calc.montant_reference(totaux_b["depenses"], reference, devises),
            variation_depenses=calc.montant_reference(variation("depenses"), reference, devises),
            variation_depenses_pct=calc.variation_pct(totaux_a["depenses"], totaux_b["depenses"]),
            epargne_a=calc.montant_reference(totaux_a["epargne"], reference, devises),
            epargne_b=calc.montant_reference(totaux_b["epargne"], reference, devises),
            variation_epargne=calc.montant_reference(variation("epargne"), reference, devises),
            variation_epargne_pct=calc.variation_pct(totaux_a["epargne"], totaux_b["epargne"]),
            lignes=lignes,
            constats=constats,
        )

    def mensuel(self, mois: str) -> RapportMensuel:
        if not MOIS_RE.match(mois or ""):
            raise validation("Mois attendu au format AAAA-MM.", "mois")
        annee, numero = int(mois[:4]), int(mois[5:7])
        if annee < 1:
            raise validation("Mois attendu au format AAAA-MM.", "mois")
        debut, fin = calc.borne_mois(annee, numero)
        annee_avant, mois_avant = calc.mois_precedent(annee, numero)
        debut_avant, fin_avant = calc.borne_mois(annee_avant, mois_avant)
        with self.db.lecture() as s:
            reference, devises = calc.contexte(s)
            totaux = self._totaux(s, debut, fin, reference)
            revenus, depenses, epargne = totaux["revenus"], totaux["depenses"], totaux["epargne"]
            solde = None if revenus is None or depenses is None else revenus - depenses
            taux = _taux_epargne(epargne, revenus)
            lignes_categorie, _total_c = self.analyses.lignes_groupe(s, debut, fin, "CATEGORIE")
            lignes_nature, _total_n = self.analyses.lignes_groupe(s, debut, fin, "NATURE")
            budgets, depassements = calc.budgets_periode(
                s, calc.fabriquer_service_budgets(self.db, self.horloge), debut, fin, devises,
            )
            _rap_avant, depassements_avant = calc.budgets_periode(
                s, calc.fabriquer_service_budgets(self.db, self.horloge), debut_avant, fin_avant, devises,
            )
            calc.marquer_recurrents(depassements, depassements_avant)
            comparaison = self._comparaison_totaux(s, debut_avant, fin_avant, debut, fin, reference, devises)

            constats: list[Constat] = list(comparaison.constats)
            if taux is not None:
                constats.append(Constat(
                    code="TAUX_EPARGNE",
                    libelle="Taux d’épargne",
                    justification=(
                        f"L’épargne nette de {calc.formater(calc.montant_reference(epargne, reference, devises))} "
                        f"représente {taux} % des revenus du mois "
                        f"({calc.formater(calc.montant_reference(revenus, reference, devises))})."
                    ),
                    pourcentage=taux,
                ))
            if lignes_categorie and lignes_categorie[0].pourcentage is not None and lignes_categorie[0].libelle:
                premiere = lignes_categorie[0]
                constats.append(Constat(
                    code="CATEGORIE_PRINCIPALE",
                    libelle=f"Catégorie principale — {premiere.libelle}",
                    justification=(
                        f"{premiere.libelle} représente {premiere.pourcentage} % des dépenses du mois "
                        f"({calc.formater(premiere.montant)})."
                    ),
                    montant=premiere.montant,
                    pourcentage=premiere.pourcentage,
                ))
            for depassement in depassements:
                constats.append(calc.constat_depassement(depassement))

            return RapportMensuel(
                mois=mois,
                periode=PeriodeSortie(periode="MOIS", debut=debut.isoformat(), fin=fin.isoformat()),
                revenus=calc.montant_reference(revenus, reference, devises),
                depenses=calc.montant_reference(depenses, reference, devises),
                epargne=calc.montant_reference(epargne, reference, devises),
                solde=calc.montant_reference(solde, reference, devises),
                taux_epargne=taux,
                depenses_par_categorie=lignes_categorie,
                depenses_par_nature=lignes_nature,
                budgets=budgets,
                depassements=depassements,
                comparaison=comparaison,
                constats=constats,
            )

    def annuel(self, annee: int) -> SyntheseAnnuelle:
        if annee < 1 or annee > 9999:
            raise validation("Année attendue entre 1 et 9999.", "annee")
        debut, fin = date(annee, 1, 1), date(annee, 12, 31)
        if annee > 1:
            debut_avant, fin_avant = date(annee - 1, 1, 1), date(annee - 1, 12, 31)
        else:
            debut_avant = fin_avant = None
        with self.db.lecture() as s:
            reference, devises = calc.contexte(s)
            lignes_mois: list[SyntheseMois] = []
            totaux_annuels = self._totaux(s, debut, fin, reference)
            for numero in range(1, 13):
                m_debut, m_fin = calc.borne_mois(annee, numero)
                mois_totaux = self._totaux(s, m_debut, m_fin, reference)
                rev, dep, ep = mois_totaux["revenus"], mois_totaux["depenses"], mois_totaux["epargne"]
                lignes_mois.append(SyntheseMois(
                    mois=f"{annee:04d}-{numero:02d}",
                    revenus=calc.montant_reference(rev, reference, devises),
                    depenses=calc.montant_reference(dep, reference, devises),
                    epargne=calc.montant_reference(ep, reference, devises),
                    solde=calc.montant_reference(
                        None if rev is None or dep is None else rev - dep, reference, devises),
                    taux_epargne=_taux_epargne(ep, rev),
                ))
            lignes_categorie, _tc = self.analyses.lignes_groupe(s, debut, fin, "CATEGORIE")
            lignes_nature, _tn = self.analyses.lignes_groupe(s, debut, fin, "NATURE")
            if debut_avant is not None:
                comparaison = self._comparaison_totaux(s, debut_avant, fin_avant, debut, fin, reference, devises)
            else:  # année 1 : pas d'année précédente représentable
                comparaison = self._comparaison_totaux(s, debut, fin, debut, fin, reference, devises)
            taux_annuel = _taux_epargne(totaux_annuels["epargne"], totaux_annuels["revenus"])
            constats: list[Constat] = list(comparaison.constats)
            if taux_annuel is not None:
                constats.append(Constat(
                    code="TAUX_EPARGNE",
                    libelle="Taux d’épargne annuel",
                    justification=(
                        f"L’épargne nette de l’année représente {taux_annuel} % des revenus annuels."
                    ),
                    pourcentage=taux_annuel,
                ))
            if lignes_categorie and lignes_categorie[0].pourcentage is not None and lignes_categorie[0].libelle:
                premiere = lignes_categorie[0]
                constats.append(Constat(
                    code="CATEGORIE_PRINCIPALE",
                    libelle=f"Catégorie principale — {premiere.libelle}",
                    justification=(
                        f"{premiere.libelle} représente {premiere.pourcentage} % des dépenses de l’année "
                        f"({calc.formater(premiere.montant)})."
                    ),
                    montant=premiere.montant,
                    pourcentage=premiere.pourcentage,
                ))
            solde_annuel = None
            if totaux_annuels["revenus"] is not None and totaux_annuels["depenses"] is not None:
                solde_annuel = totaux_annuels["revenus"] - totaux_annuels["depenses"]
            return SyntheseAnnuelle(
                annee=annee,
                periode=PeriodeSortie(periode="ANNEE", debut=debut.isoformat(), fin=fin.isoformat()),
                mois=lignes_mois,
                totaux=TotauxRapport(
                    revenus=calc.montant_reference(totaux_annuels["revenus"], reference, devises),
                    depenses=calc.montant_reference(totaux_annuels["depenses"], reference, devises),
                    epargne=calc.montant_reference(totaux_annuels["epargne"], reference, devises),
                    solde=calc.montant_reference(solde_annuel, reference, devises),
                    taux_epargne=taux_annuel,
                ),
                depenses_par_categorie=lignes_categorie,
                depenses_par_nature=lignes_nature,
                comparaison=comparaison,
                constats=constats,
            )
