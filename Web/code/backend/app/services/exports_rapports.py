"""Export Excel/PDF d'un rapport (EXP-02 ; UC-062, EF-RA-004).

Les chiffres proviennent des mêmes services que l'écran (RAP-01/RAP-02) et des
mêmes lignes que l'export CSV (EXP-01) : le fichier produit porte les mêmes
montants que ceux affichés (CA-RA-02). Un montant `null` (taux manquant) est
écrit « Taux manquant », comme à l'écran.
"""
from __future__ import annotations

import io
from collections.abc import Callable
from datetime import datetime

from openpyxl import Workbook
from openpyxl.styles import Font
from openpyxl.utils import get_column_letter
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.core.database import BaseDonnees
from app.core.errors import validation
from app.schemas.analyses import RapportMensuel, SyntheseAnnuelle
from app.schemas.communs import Montant
from app.services.rapports import ServiceRapports
from app.services.sauvegardes import COLONNES_TRANSACTIONS, ServiceSauvegardes

TAUX_MANQUANT = "Taux manquant"

# (titre, lignes de synthèse « étiquette/valeur », tables (feuille, en-têtes, lignes))
Sections = tuple[str, list[tuple[str, str]], list[tuple[str, list[str], list[list[str]]]]]


def _texte(montant: Montant | None) -> str:
    return TAUX_MANQUANT if montant is None else f"{montant.montant} {montant.devise}"


def _pct(pourcentage: str | None) -> str:
    return "-" if pourcentage is None else f"{pourcentage} %"


def _repartition(lignes) -> list[list[str]]:
    return [
        [str(ligne.libelle or ligne.categorie or ""), _texte(ligne.montant), _pct(ligne.pourcentage)]
        for ligne in lignes
    ]


def _comparaison_totaux(comparaison) -> list[list[str]]:
    return [
        ["Revenus", _texte(comparaison.revenus_a), _texte(comparaison.revenus_b),
         _texte(comparaison.variation_revenus), _pct(comparaison.variation_revenus_pct)],
        ["Dépenses nettes", _texte(comparaison.depenses_a), _texte(comparaison.depenses_b),
         _texte(comparaison.variation_depenses), _pct(comparaison.variation_depenses_pct)],
        ["Épargne nette", _texte(comparaison.epargne_a), _texte(comparaison.epargne_b),
         _texte(comparaison.variation_epargne), _pct(comparaison.variation_epargne_pct)],
    ]


def _comparaison_categories(comparaison) -> list[list[str]]:
    return [
        [str(ligne.libelle), _texte(ligne.montant_a), _texte(ligne.montant_b),
         _texte(ligne.variation), _pct(ligne.variation_pct), str(ligne.classe)]
        for ligne in comparaison.lignes
    ]


def _constats(constats) -> list[list[str]]:
    return [
        [str(c.code), str(c.libelle), str(c.justification), _texte(c.montant), _pct(c.pourcentage)]
        for c in constats
    ]


def _sections_mensuel(rapport: RapportMensuel) -> Sections:
    synthese = [
        ("Période", f"{rapport.periode.debut} au {rapport.periode.fin}"),
        ("Revenus", _texte(rapport.revenus)),
        ("Dépenses nettes", _texte(rapport.depenses)),
        ("Épargne nette", _texte(rapport.epargne)),
        ("Solde du mois", _texte(rapport.solde)),
        ("Taux d'épargne", _pct(rapport.taux_epargne)),
    ]
    budgets: list[list[str]] = []
    for budget in rapport.budgets:
        budgets.append([
            str(budget.libelle), "-", _texte(budget.limite), _texte(budget.depense),
            _texte(budget.reste), _pct(budget.consommation_pct), _texte(budget.depassement),
        ])
        for ligne in budget.par_categorie:
            budgets.append([
                str(budget.libelle), str(ligne.categorie), _texte(ligne.limite),
                _texte(ligne.depense), _texte(ligne.reste), _pct(ligne.consommation_pct),
                _texte(ligne.depassement),
            ])
    depassements = [
        [str(d.budget_libelle), str(d.categorie or "-"), _texte(d.limite), _texte(d.depense),
         _texte(d.depassement), "Oui" if d.recurrent else "Non"]
        for d in rapport.depassements
    ]
    tables = [
        ("Categories", ["Catégorie", "Montant", "Part (%)"], _repartition(rapport.depenses_par_categorie)),
        ("Natures", ["Nature", "Montant", "Part (%)"], _repartition(rapport.depenses_par_nature)),
        ("Budgets", ["Budget", "Catégorie", "Limite", "Dépense", "Reste", "Consommation (%)", "Dépassement"], budgets),
        ("Depassements", ["Budget", "Catégorie", "Limite", "Dépense", "Dépassement", "Récurrent"], depassements),
        ("Comparaison", ["Indicateur", "Période précédente", "Mois", "Variation", "Variation (%)"],
         _comparaison_totaux(rapport.comparaison)),
        ("ComparaisonCategories", ["Catégorie", "Montant A", "Montant B", "Variation", "Variation (%)", "Classe"],
         _comparaison_categories(rapport.comparaison)),
        ("Constats", ["Code", "Libellé", "Justification", "Montant", "Pourcentage (%)"],
         _constats(rapport.constats)),
    ]
    return (f"Bilan mensuel {rapport.mois}", synthese, tables)


def _sections_annuel(synthese: SyntheseAnnuelle) -> Sections:
    totaux = synthese.totaux
    lignes = [
        ("Période", f"{synthese.periode.debut} au {synthese.periode.fin}"),
        ("Revenus annuels", _texte(totaux.revenus)),
        ("Dépenses nettes annuelles", _texte(totaux.depenses)),
        ("Épargne nette annuelle", _texte(totaux.epargne)),
        ("Solde annuel", _texte(totaux.solde)),
        ("Taux d'épargne annuel", _pct(totaux.taux_epargne)),
    ]
    mois = [
        [str(m.mois), _texte(m.revenus), _texte(m.depenses), _texte(m.epargne),
         _texte(m.solde), _pct(m.taux_epargne)]
        for m in synthese.mois
    ]
    tables = [
        ("Mois", ["Mois", "Revenus", "Dépenses nettes", "Épargne nette", "Solde", "Taux d'épargne (%)"], mois),
        ("Categories", ["Catégorie", "Montant", "Part (%)"], _repartition(synthese.depenses_par_categorie)),
        ("Natures", ["Nature", "Montant", "Part (%)"], _repartition(synthese.depenses_par_nature)),
        ("Comparaison", ["Indicateur", "Année précédente", "Année", "Variation", "Variation (%)"],
         _comparaison_totaux(synthese.comparaison)),
        ("ComparaisonCategories", ["Catégorie", "Montant A", "Montant B", "Variation", "Variation (%)", "Classe"],
         _comparaison_categories(synthese.comparaison)),
        ("Constats", ["Code", "Libellé", "Justification", "Montant", "Pourcentage (%)"],
         _constats(synthese.constats)),
    ]
    return (f"Synthese annuelle {synthese.annee}", lignes, tables)


def _vers_xlsx(titre: str, synthese: list[tuple[str, str]], tables) -> bytes:
    classeur = Workbook()
    feuille = classeur.active
    feuille.title = "Synthèse"
    feuille["A1"] = titre
    feuille["A1"].font = Font(bold=True, size=14)
    for rang, (etiquette, valeur) in enumerate(synthese, start=3):
        feuille.cell(row=rang, column=1, value=etiquette).font = Font(bold=True)
        feuille.cell(row=rang, column=2, value=valeur)
    for nom, en_tetes, lignes in tables:
        f = classeur.create_sheet(nom[:31])
        for colonne, en_tete in enumerate(en_tetes, start=1):
            cellule = f.cell(row=1, column=colonne, value=en_tete)
            cellule.font = Font(bold=True)
        for rang, ligne in enumerate(lignes, start=2):
            for colonne, valeur in enumerate(ligne, start=1):
                f.cell(row=rang, column=colonne, value=valeur)
        for colonne in range(1, len(en_tetes) + 1):
            f.column_dimensions[get_column_letter(colonne)].width = 24
        f.column_dimensions["A"].width = 30
    feuille.column_dimensions["A"].width = 30
    feuille.column_dimensions["B"].width = 40
    tampon = io.BytesIO()
    classeur.save(tampon)
    return tampon.getvalue()


def _pdf_texte(texte: str) -> str:
    # Les polices standard du PDF sont limitées à WinAnsi : on écarte les glyphes absents.
    return (
        texte.replace("\u2019", "'").replace("\u2018", "'").replace("\u201c", '"')
        .replace("\u201d", '"').replace("\u2192", "->").replace("\u2014", "-")
        .replace("\u2026", "...").replace("\u0153", "oe").replace("\u00bb", "").replace("\u00ab", "")
    )


def _vers_pdf(titre: str, synthese: list[tuple[str, str]], tables) -> bytes:
    tampon = io.BytesIO()
    # pageCompression=0 : flux non compressés, PDF lisible et vérifiable localement.
    document = SimpleDocTemplate(
        tampon, pagesize=A4, leftMargin=1.5 * cm, rightMargin=1.5 * cm,
        topMargin=1.5 * cm, bottomMargin=1.5 * cm, title=_pdf_texte(titre),
        pageCompression=0,
    )
    styles = getSampleStyleSheet()
    cellule = styles["Normal"]
    cellule.fontSize = 9
    cellule.leading = 11
    histoire = [Paragraph(_pdf_texte(titre), styles["Title"]), Spacer(1, 0.4 * cm)]
    if synthese:
        lignes = [[Paragraph(_pdf_texte(etiquette), cellule), Paragraph(_pdf_texte(valeur), cellule)]
                  for etiquette, valeur in synthese]
        tableau = Table(lignes, colWidths=[6 * cm, 11 * cm])
        tableau.setStyle(TableStyle([
            ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
            ("BACKGROUND", (0, 0), (0, -1), colors.lightgrey),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ]))
        histoire.append(tableau)
        histoire.append(Spacer(1, 0.4 * cm))
    for nom, en_tetes, lignes in tables:
        histoire.append(Paragraph(_pdf_texte(nom), styles["Heading2"]))
        donnees = [[Paragraph(_pdf_texte(e), cellule) for e in en_tetes]]
        donnees += [[Paragraph(_pdf_texte(v), cellule) for v in ligne] for ligne in lignes]
        tableau = Table(donnees, repeatRows=1)
        tableau.setStyle(TableStyle([
            ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
            ("BACKGROUND", (0, 0), (-1, 0), colors.lightgrey),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ]))
        histoire.append(tableau)
        histoire.append(Spacer(1, 0.4 * cm))
    document.build(histoire)
    return tampon.getvalue()


class ServiceExportsRapports:
    def __init__(self, db: BaseDonnees, horloge: Callable[[], datetime]) -> None:
        self.db = db
        self.horloge = horloge

    def exporter(
        self,
        rapport: str,
        format_export: str,
        mois: str | None,
        annee: int | None,
        periode: str | None,
        debut,
        fin,
        compte_id: int | None,
        categorie_id: int | None,
        type_operation: str | None,
        statut: str | None,
    ) -> tuple[bytes, str]:
        """Fichier (contenu, nom) du rapport demandé, aux chiffres de l'écran."""
        if rapport == "MENSUEL":
            if not mois:
                raise validation("Le mois est requis pour exporter le bilan mensuel.", "mois")
            titre, synthese, tables = _sections_mensuel(ServiceRapports(self.db, self.horloge).mensuel(mois))
            base = f"rapport-mensuel-{mois}"
        elif rapport == "ANNUEL":
            if annee is None:
                raise validation("L'année est requise pour exporter la synthèse annuelle.", "annee")
            titre, synthese, tables = _sections_annuel(ServiceRapports(self.db, self.horloge).annuel(annee))
            base = f"rapport-annuel-{annee}"
        elif rapport == "TRANSACTIONS":
            lignes = ServiceSauvegardes(self.db, self.horloge).transactions_filtrees(
                periode, debut, fin, compte_id, categorie_id, type_operation, statut,
            )
            titre = "Transactions"
            synthese = []
            tables = [(
                "Transactions",
                list(COLONNES_TRANSACTIONS),
                [[str(ligne[colonne]) for colonne in COLONNES_TRANSACTIONS] for ligne in lignes],
            )]
            base = "transactions"
        else:
            raise validation("Rapport inconnu.", "rapport", valeurs_admises=["MENSUEL", "ANNUEL", "TRANSACTIONS"])

        if format_export == "XLSX":
            return _vers_xlsx(titre, synthese, tables), f"{base}.xlsx"
        if format_export == "PDF":
            return _vers_pdf(titre, synthese, tables), f"{base}.pdf"
        raise validation("Format inconnu.", "format", valeurs_admises=["XLSX", "PDF"])
