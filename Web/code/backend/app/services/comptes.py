"""Comptes et devises (CPT-01 à CPT-09, CPT-11, DEV-01 ; UC-001 à UC-005, UC-031).

Le solde n'est jamais saisi : il vient de la vue v_solde_compte (solde initial et
mouvements des opérations actives, EF-CPT-002). Les devises ne s'additionnent jamais
entre elles (EF-FX-003) ; un total converti précise sa devise et son taux (EF-CO-003).
"""
from __future__ import annotations

from collections.abc import Callable
from datetime import date, datetime

from sqlalchemy.orm import Session

from app.core import periodes
from app.core.database import BaseDonnees
from app.core.errors import ErreurMetier, non_trouve, validation
from app.core.money import ecrire_montant, lire_montant
from app.core.pagination import decoder_curseur, page, verifier_limite
from app.models.comptes import Compte
from app.models.referentiel import Devise
from app.repositories.comptes import CompteRepository, LigneMouvement
from app.repositories.historique import HistoriqueRepository
from app.repositories.parametres import DeviseRepository, ParametreRepository
from app.repositories.sources import SourceFinancementRepository
from app.schemas.communs import Montant
from app.schemas.comptes import (
    CompteDeviseSortie, CompteEntree, CompteSortie, DeviseSortie, ListeComptes, ListeMouvements,
    MouvementSortie, PatrimoineSortie, SourceFinancementSortie,
)
from app.services.taux import convertir_montant, vers_sortie
from app.utils.temps import iso_utc

ENTITE = "compte"


def _nom_valide(nom: str) -> str:
    nom = " ".join(nom.split())
    if not nom:
        raise validation("Le nom du compte est obligatoire.", "nom")
    return nom


def _devise_utilisable(devises: dict[str, Devise], code: str, champ: str) -> Devise:
    devise = devises.get(code)
    if devise is None or not devise.active:
        raise validation("Devise inconnue ou inactive.", champ, valeurs_admises=[c for c, d in devises.items() if d.active])
    return devise


def _etat(compte: Compte) -> dict:
    return {"nom": compte.nom, "type_compte": compte.type_compte, "est_epargne": bool(compte.est_epargne),
            "actif": bool(compte.actif)}


class ServiceComptes:
    def __init__(self, db: BaseDonnees, horloge: Callable[[], datetime]) -> None:
        self.db = db
        self.horloge = horloge

    # ---------- lecture ----------
    def _sorties(self, s: Session, comptes: list[Compte]) -> list[CompteSortie]:
        decimales = {code: d.decimales for code, d in DeviseRepository(s).toutes().items()}
        soldes = CompteRepository(s).soldes([c.id for c in comptes])

        def montant(mineur: int, code: str) -> Montant:
            return Montant(montant=ecrire_montant(mineur, decimales[code]), devise=code)

        return [CompteSortie(
            id=c.id, nom=c.nom, type_compte=c.type_compte, est_epargne=bool(c.est_epargne), actif=bool(c.actif),
            cree_le=c.cree_le, desactive_le=c.desactive_le,
            devises=[CompteDeviseSortie(
                devise=cd.devise_code,
                solde=montant(soldes[(c.id, cd.devise_code)], cd.devise_code),
                solde_initial=montant(cd.solde_initial_mineur, cd.devise_code),
            ) for cd in c.devises],
        ) for c in comptes]

    def _compte(self, s: Session, compte_id: int) -> Compte:
        compte = CompteRepository(s).lire(compte_id)
        if compte is None:
            raise non_trouve("Compte", compte_id)
        return compte

    def lister(self, *, actif: bool | None, type_compte: str | None, limite: int | None, curseur: str | None) -> ListeComptes:
        limite = verifier_limite(limite)
        apres = decoder_curseur(curseur, (int,))
        with self.db.lecture() as s:
            comptes = CompteRepository(s).lister(actif=actif, type_compte=type_compte,
                                                 apres_id=None if apres is None else apres[0], limite=limite + 1)
            gardes, suivant = page(comptes, limite, lambda c: [c.id])
            return ListeComptes(elements=self._sorties(s, gardes), curseur_suivant=suivant)

    def lire(self, compte_id: int) -> CompteSortie:
        with self.db.lecture() as s:
            return self._sorties(s, [self._compte(s, compte_id)])[0]

    def devises(self) -> list[DeviseSortie]:
        with self.db.lecture() as s:
            return [DeviseSortie(code=d.code, nom=d.nom, symbole=d.symbole, decimales=d.decimales, active=bool(d.active))
                    for d in DeviseRepository(s).toutes().values()]

    # ---------- création et modification ----------
    def creer(self, entree: CompteEntree) -> CompteSortie:
        nom = _nom_valide(entree.nom)
        codes = [d.devise for d in entree.devises]
        if len(set(codes)) != len(codes):
            raise validation("Une même devise ne peut figurer qu'une fois.", "devises")
        with self.db.ecriture() as s:
            depot = CompteRepository(s)
            if depot.nom_pris(nom):
                raise validation("Un compte porte déjà ce nom.", "nom")
            toutes = DeviseRepository(s).toutes()
            lignes = []
            for i, d in enumerate(entree.devises):
                devise = _devise_utilisable(toutes, d.devise, f"devises.{i}.devise")
                lignes.append((d.devise, lire_montant(d.solde_initial, devise.decimales, f"devises.{i}.solde_initial", positif=False)))
            # D-08 : un compte de type EPARGNE est un compte d'épargne (le trigger le garantit aussi).
            compte = depot.creer(nom, entree.type_compte, entree.est_epargne or entree.type_compte == "EPARGNE", lignes)
            for code, solde_initial in lignes:
                depot.creer_source_initiale(compte.id, code, solde_initial)
            HistoriqueRepository(s).journaliser("CREATION", ENTITE, compte.id, nouvelle={
                **_etat(compte), "devises": [{"devise": c, "solde_initial_mineur": m} for c, m in lignes]})
            return self._sorties(s, [compte])[0]

    def modifier(self, compte_id: int, nom: str | None, type_compte: str | None) -> CompteSortie:
        if nom is None and type_compte is None:
            raise validation("Indiquez au moins le nom ou le type du compte.", "nom")
        with self.db.ecriture() as s:
            compte = self._compte(s, compte_id)
            if not compte.actif:
                raise ErreurMetier("COMPTE_INACTIF", "Ce compte est désactivé : réactivez-le pour le modifier.")
            avant = _etat(compte)
            if nom is not None:
                nom = _nom_valide(nom)
                if CompteRepository(s).nom_pris(nom, sauf_id=compte.id):
                    raise validation("Un compte porte déjà ce nom.", "nom")
                compte.nom = nom
            if type_compte is not None:
                compte.type_compte = type_compte
                if type_compte == "EPARGNE":
                    compte.est_epargne = 1  # D-08
            CompteRepository(s).actualiser(compte)
            apres = _etat(compte)
            if apres != avant:
                HistoriqueRepository(s).journaliser("MODIFICATION", ENTITE, compte.id, ancienne=avant, nouvelle=apres)
            return self._sorties(s, [compte])[0]

    def ajouter_devise(self, compte_id: int, code: str, solde_initial: str) -> CompteDeviseSortie:
        """UC-002 : une devise ajoutée ne peut plus être retirée ni voir son solde initial changer."""
        with self.db.ecriture() as s:
            compte = self._compte(s, compte_id)
            if not compte.actif:
                raise ErreurMetier("COMPTE_INACTIF", "Ce compte est désactivé : réactivez-le pour y ajouter une devise.")
            devise = _devise_utilisable(DeviseRepository(s).toutes(), code, "devise")
            if any(cd.devise_code == code for cd in compte.devises):
                raise validation("Ce compte tient déjà cette devise.", "devise")
            initial = lire_montant(solde_initial, devise.decimales, "solde_initial", positif=False)
            CompteRepository(s).ajouter_devise(compte, code, initial)
            CompteRepository(s).creer_source_initiale(compte.id, code, initial)
            HistoriqueRepository(s).journaliser("MODIFICATION", ENTITE, compte.id,
                                                nouvelle={"devise_ajoutee": code, "solde_initial_mineur": initial})
            sortie = self._sorties(s, [compte])[0]
            return next(d for d in sortie.devises if d.devise == code)

    def sources(self, compte_id: int, *, devise: str | None,
                avec_restant_seulement: bool) -> list[SourceFinancementSortie]:
        with self.db.lecture() as s:
            self._compte(s, compte_id)
            devises = DeviseRepository(s).toutes()
            if devise is not None and (devise not in devises or not devises[devise].active):
                raise validation("Devise inconnue ou inactive.", "devise")
            sources = SourceFinancementRepository(s).lister(compte_id, devise)
            sorties = []
            for source in sources:
                if avec_restant_seulement and source.restant_mineur <= 0:
                    continue
                decimales = devises[source.devise_code].decimales
                sorties.append(SourceFinancementSortie(
                    id=source.id, compte_id=source.compte_id, nature_source=source.nature_source,
                    description=source.description,
                    total=Montant(montant=ecrire_montant(source.total_mineur, decimales), devise=source.devise_code),
                    restant=Montant(montant=ecrire_montant(source.restant_mineur, decimales), devise=source.devise_code),
                ))
            return sorties

    # ---------- état ----------
    def desactiver(self, compte_id: int, motif: str | None) -> CompteSortie:
        """UC-005 : l'historique reste ; un compte d'épargne non vide est refusé (EF-CO-005)."""
        with self.db.ecriture() as s:
            compte = self._compte(s, compte_id)
            if not compte.actif:
                return self._sorties(s, [compte])[0]
            if compte.est_epargne and CompteRepository(s).a_un_solde_non_nul(compte.id):
                raise ErreurMetier("EPARGNE_NON_VIDE",
                                   "Ce compte d'épargne contient encore des fonds : transférez-les avant de le désactiver.")
            compte.actif, compte.desactive_le = 0, iso_utc(self.horloge())
            CompteRepository(s).actualiser(compte)
            HistoriqueRepository(s).journaliser("DESACTIVATION", ENTITE, compte.id, ancienne={"actif": True},
                                                nouvelle={"actif": False}, motif=(motif or "").strip() or None)
            return self._sorties(s, [compte])[0]

    def reactiver(self, compte_id: int) -> CompteSortie:
        with self.db.ecriture() as s:
            compte = self._compte(s, compte_id)
            if not compte.actif:
                compte.actif, compte.desactive_le = 1, None
                CompteRepository(s).actualiser(compte)
                HistoriqueRepository(s).journaliser("MODIFICATION", ENTITE, compte.id, ancienne={"actif": False},
                                                    nouvelle={"actif": True})
            return self._sorties(s, [compte])[0]

    def designer_epargne(self, compte_id: int, est_epargne: bool) -> CompteSortie:
        """UC-031 : l'épargne est un compte réel désigné ou créé (EF-EP-008)."""
        with self.db.ecriture() as s:
            compte = self._compte(s, compte_id)
            depot = CompteRepository(s)
            if bool(compte.est_epargne) == est_epargne:
                return self._sorties(s, [compte])[0]
            if not est_epargne:
                if compte.type_compte == "EPARGNE":
                    raise validation("Un compte de type Épargne reste un compte d'épargne : changez d'abord son type.",
                                     "est_epargne")
                if depot.finance_un_objectif_en_cours(compte.id):
                    raise validation("Ce compte porte un objectif d'épargne en cours.", "est_epargne")
                if depot.a_un_solde_non_nul(compte.id):
                    raise ErreurMetier("EPARGNE_NON_VIDE",
                                       "Ce compte d'épargne contient encore des fonds : transférez-les avant de lui retirer cette qualité.")
            compte.est_epargne = int(est_epargne)
            depot.actualiser(compte)
            HistoriqueRepository(s).journaliser("MODIFICATION", ENTITE, compte.id, ancienne={"est_epargne": not est_epargne},
                                                nouvelle={"est_epargne": est_epargne})
            return self._sorties(s, [compte])[0]

    # ---------- relevé et patrimoine ----------
    def releve(self, compte_id: int, *, devise: str | None, periode: str | None, debut: date | None, fin: date | None,
               limite: int | None, curseur: str | None) -> ListeMouvements:
        """CPT-09 : mouvements du compte, plus une ligne d'ouverture par devise (INC-14, INC-16)."""
        limite = verifier_limite(limite)
        apres = decoder_curseur(curseur, (str, int, int))
        with self.db.lecture() as s:
            compte = self._compte(s, compte_id)
            if devise is not None and all(cd.devise_code != devise for cd in compte.devises):
                # Le contrat ne liste que VALIDATION pour CPT-09 (INC-17).
                raise validation("Ce compte ne tient pas cette devise.", "devise")
            choisie = periodes.periode_choisie(periode, ParametreRepository(s).lire("periode_defaut").valeur, debut, fin)
            premier, dernier = periodes.bornes(choisie, self.horloge().date(), debut, fin)
            decimales = {code: d.decimales for code, d in DeviseRepository(s).toutes().items()}
            lignes = CompteRepository(s).releve(compte.id, devise=devise, debut=premier.isoformat(), fin=dernier.isoformat(),
                                                apres=apres, limite=limite + 1)
            gardees, suivant = page(lignes, limite, lambda m: [m.date, m.rang, m.id])
            return ListeMouvements(elements=[self._mouvement(m, decimales) for m in gardees], curseur_suivant=suivant)

    @staticmethod
    def _mouvement(m: LigneMouvement, decimales: dict[str, int]) -> MouvementSortie:
        return MouvementSortie(
            nature=m.nature, id=m.id, operation_id=m.operation_id, type_operation=m.type_operation, date=m.date,
            description=m.description, statut=m.statut,
            montant=Montant(montant=ecrire_montant(m.montant_mineur, decimales[m.devise_code]), devise=m.devise_code),
        )

    def patrimoine(self) -> PatrimoineSortie:
        """CPT-11 : soldes des comptes actifs devise par devise, et total converti au taux courant (§12.11)."""
        with self.db.lecture() as s:
            decimales = {code: d.decimales for code, d in DeviseRepository(s).toutes().items()}
            reference = ParametreRepository(s).lire("devise_reference").valeur
            par_devise = CompteRepository(s).patrimoine_par_devise()
            sortie = PatrimoineSortie(par_devise=[
                Montant(montant=ecrire_montant(m, decimales[code]), devise=code) for code, m in par_devise])
            total, taux = 0, None
            for code, mineur in par_devise:
                if code == reference or mineur == 0:
                    total += mineur if code == reference else 0
                    continue
                try:
                    conversion = convertir_montant(s, mineur, code, reference)
                except ErreurMetier as e:
                    if e.code == "TAUX_NON_INITIALISE":
                        return sortie  # total absent tant que le taux n'est pas fixé (contrat : Patrimoine)
                    raise
                total += conversion.montant_cible_mineur
                taux = conversion.taux
            sortie.total_reference = Montant(montant=ecrire_montant(total, decimales[reference]), devise=reference)
            sortie.taux_utilise = None if taux is None else vers_sortie(taux)
            return sortie
