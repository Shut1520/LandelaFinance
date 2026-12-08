"""Analyse des dépenses (ANA-01 ; UC-052 ; EF-AN-001 à EF-AN-003).

Les montants sont agrégés par groupe et par devise d'origine, puis convertis dans la
devise de référence (EF-FX-009) : une ligne dont la conversion est impossible (taux
absent) porte des montants `null`, jamais un zéro trompeur (EF-FX-013). Le total est
`null` dès qu'une ligne n'a pas pu être convertie ; sinon il est la somme des lignes
affichées, arrondies groupe par groupe.
"""
from __future__ import annotations

from collections.abc import Callable
from datetime import date, datetime

from sqlalchemy.orm import Session

from app.core import periodes
from app.core.database import Database
from app.core.errors import ErreurMetier, validation
from app.core.money import ecrire_montant
from app.repositories.analyses import AnalysesRepository
from app.repositories.parametres import DeviseRepository, ParametreRepository
from app.schemas.tableau import Analyse
from app.services.taux import convertir_montant

GROUPES = ("CATEGORIE", "NATURE", "COMPTE", "MOIS")


class ServiceAnalyses:
    def __init__(self, db: Database, horloge: Callable[[], datetime]) -> None:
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
        total = 0
        for code, mineur in par_devise.items():
            if code == reference:
                total += mineur
                continue
            try:
                total += convertir_montant(s, mineur, code, reference).montant_cible_mineur
            except ErreurMetier as erreur:
                if erreur.code == "TAUX_NON_INITIALISE":
                    return None
                raise
        return total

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
            devises = DeviseRepository(s).toutes()
            parametre = ParametreRepository(s).lire("devise_reference")
            reference = parametre.valeur if parametre else "USD"
            if reference not in devises or not devises[reference].active:
                raise validation("Devise de référence inconnue ou inactive.", "devise_reference")
            depot = AnalysesRepository(s)
            if groupe == "CATEGORIE":
                brutes = depot.par_categorie(debut_iso, fin_iso, net)
            elif groupe == "NATURE":
                brutes = depot.par_nature(debut_iso, fin_iso, net)
            elif groupe == "COMPTE":
                brutes = depot.par_compte(debut_iso, fin_iso, net)
            else:
                brutes = depot.par_mois(debut_iso, fin_iso, net)

            accumulateur: dict = {}
            libelles: dict = {}
            for ligne in brutes:
                cle = ligne["cle"]
                libelles[cle] = ligne["libelle"]
                par_devise = accumulateur.setdefault(cle, {})
                code = ligne["devise_code"]
                par_devise[code] = par_devise.get(code, 0) + int(ligne["montant_mineur"])

            construites: list[tuple[int | None, str, dict]] = []
            total = 0
            total_complet = True
            for cle, par_devise in accumulateur.items():
                valeur = self._total_groupe(s, par_devise, reference)
                montant = None if valeur is None else {
                    "montant": ecrire_montant(valeur, devises[reference].decimales),
                    "devise": reference,
                }
                if valeur is None:
                    total_complet = False
                else:
                    total += valeur
                libelle_tri = cle if cle is not None else ""
                if groupe in ("CATEGORIE", "NATURE", "COMPTE"):
                    libelle_tri = str(libelles[cle] or "")
                construites.append((valeur, libelle_tri, {
                    "categorie_id": cle if groupe == "CATEGORIE" else None,
                    "categorie": libelles[cle] if groupe in ("CATEGORIE", "NATURE", "COMPTE") else None,
                    "periode": cle if groupe == "MOIS" else None,
                    "revenus": None,
                    "depenses": montant,
                    "montant": montant,
                }))

            # EF-AN-003 : classement des groupes par montant décroissant, lignes non
            # converties en dernier.
            construites.sort(key=lambda e: (e[0] is None, -(e[0] if e[0] is not None else 0), e[1]))
            total_obj = None if not total_complet else {
                "montant": ecrire_montant(total, devises[reference].decimales),
                "devise": reference,
            }
            return Analyse(
                periode={"periode": choisie, "debut": debut_iso, "fin": fin_iso},
                lignes=[ligne for _, _, ligne in construites],
                total=total_obj,
            )
