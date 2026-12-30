"""Prévisions et récurrences PRV-01 à PRV-11 (UC-048 à UC-051, EF-PV-001 à 009).

Une prévision ne produit aucun mouvement : seule la dépense réelle qui la
réalise modifie les soldes. Les occurrences d'une récurrence ne sont pas
stockées toutes en avance : la première est écrite à la création, les
suivantes sont matérialisées à la demande par PRV-10 dans une fenêtre bornée.
"""
from __future__ import annotations

import calendar as _calendrier
from collections.abc import Callable
from datetime import date, datetime, timedelta

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import BaseDonnees
from app.core.errors import ErreurMetier, non_trouve, validation
from app.core.money import ecrire_montant, lire_montant
from app.core.pagination import decoder_curseur, page, verifier_limite
from app.repositories.historique import HistoriqueRepository
from app.repositories.parametres import DeviseRepository, ParametreRepository
from app.repositories.previsions import PrevisionsRepository
from app.repositories.saisie import SaisieRepository
from app.schemas.communs import Montant
from app.schemas.previsions import (
    AnnulationEntree, FraisPrevuSortie, ListePrevisions, MiseAJourEtatsSortie,
    PrevisionEntree, PrevisionModification, PrevisionSortie, RealisationEntree,
    RecurrenceEntree, RecurrenceSortie, ReportEntree,
)
from app.schemas.saisie import DepenseEntree
from app.services.saisie import ServiceSaisie

ETATS_OUVERTS = ("PREVUE", "REPORTEE", "EN_RETARD")
FENETRE_MAX_JOURS = 366
OCCURRENCES_MAX = 500


# ---------- calendrier des récurrences (fonctions pures, EF-PV-009) ----------

def _jours_dans_mois(annee: int, mois: int) -> int:
    return _calendrier.monthrange(annee, mois)[1]


def dates_theoriques(
    frequence: str, jour_du_mois: int | None, regle_jour_absent: str | None,
    ancre: date, debut: date, fin: date,
) -> list[date]:
    """Dates théoriques d'une récurrence dans [debut, fin].

    HEBDOMADAIRE : ancre + 7k jours. MENSUELLE : jour_du_mois chaque mois,
    avec DERNIER_JOUR (dernier jour du mois) ou OMISSION quand le jour n'existe
    pas. ANNUELLE : même mois/jour que l'ancre chaque année, même règle
    (29 février les années non bissextiles).
    """
    if fin < debut:
        return []
    regle = regle_jour_absent or "DERNIER_JOUR"
    sortie: list[date] = []
    if frequence == "HEBDOMADAIRE":
        delta = (debut - ancre).days
        k = 0 if delta <= 0 else -(-delta // 7)
        candidate = ancre + timedelta(days=7 * k)
        while candidate <= fin:
            if candidate >= debut:
                sortie.append(candidate)
            candidate += timedelta(days=7)
    elif frequence == "MENSUELLE":
        jour = jour_du_mois or ancre.day
        annee, mois = ancre.year, ancre.month
        while (annee, mois) <= (fin.year, fin.month):
            dernier = _jours_dans_mois(annee, mois)
            if jour <= dernier:
                candidate: date | None = date(annee, mois, jour)
            elif regle == "DERNIER_JOUR":
                candidate = date(annee, mois, dernier)
            else:
                candidate = None
            if candidate is not None and debut <= candidate <= fin and candidate >= ancre:
                sortie.append(candidate)
            mois += 1
            if mois > 12:
                mois, annee = 1, annee + 1
    else:  # ANNUELLE
        for annee in range(ancre.year, fin.year + 1):
            try:
                candidate = date(annee, ancre.month, ancre.day)
            except ValueError:
                if regle != "DERNIER_JOUR":
                    continue
                candidate = date(annee, ancre.month, _jours_dans_mois(annee, ancre.month))
            if debut <= candidate <= fin:
                sortie.append(candidate)
    return sortie


def ajuster_jour_non_ouvre(d: date, regle: str, jours_non_ouvres: set[int]) -> date:
    """AUCUNE conserve la date ; AVANT recule et APRES avance au jour ouvré."""
    if regle == "AUCUNE" or d.isoweekday() not in jours_non_ouvres:
        return d
    pas = timedelta(days=-1) if regle == "AVANT" else timedelta(days=1)
    while d.isoweekday() in jours_non_ouvres:
        d += pas
    return d


def _date_iso(texte: str | None) -> date | None:
    return None if texte is None else date.fromisoformat(texte[:10])


class ServicePrevisions:
    def __init__(self, db: BaseDonnees, horloge: Callable[[], datetime]) -> None:
        self.db = db
        self.horloge = horloge

    # ---------- helpers ----------

    def _charger(self, s: Session, prevision_id: int) -> dict:
        ligne = PrevisionsRepository(s).lire(prevision_id)
        if ligne is None:
            raise non_trouve("Prévision", prevision_id)
        return ligne

    def _devise(self, s: Session, code: str):
        devise = DeviseRepository(s).toutes().get(code)
        if devise is None or not devise.active:
            raise validation("Devise inconnue ou inactive.", "devise")
        return devise

    def _categorie(self, s: Session, categorie_id: int) -> dict:
        categorie = SaisieRepository(s).categorie(categorie_id)
        if categorie is None:
            raise non_trouve("Catégorie", categorie_id)
        if not categorie["active"] or categorie["sens"] != "DEPENSE":
            raise validation("Catégorie inactive ou incompatible avec une prévision de dépense.", "categorie_id")
        return categorie

    def _compte_suggere(self, s: Session, compte_id: int | None) -> None:
        if compte_id is not None and SaisieRepository(s).compte(compte_id) is None:
            raise non_trouve("Compte", compte_id)

    def _jours_non_ouvres(self, s: Session) -> set[int]:
        parametre = ParametreRepository(s).lire("jours_non_ouvres")
        if parametre is None:
            return {6, 7}
        try:
            jours = {int(mot.strip()) for mot in str(parametre.valeur).split(",") if mot.strip()}
        except ValueError:
            return {6, 7}
        jours = {j for j in jours if 1 <= j <= 7}
        return jours or {6, 7}

    def _recurrence_valeurs(self, rec: RecurrenceEntree, defaut_debut: date | None = None) -> dict:
        debut = rec.date_debut or defaut_debut
        if debut is None:
            raise validation("La date de début de la récurrence est requise.", "recurrence.date_debut")
        if rec.date_fin is not None and rec.date_fin < debut:
            raise validation("La date de fin doit être postérieure ou égale à la date de début.", "recurrence.date_fin")
        if rec.frequence == "MENSUELLE":
            jour: int | None = rec.jour_du_mois or debut.day
            absent = rec.regle_jour_absent or "DERNIER_JOUR"
        elif rec.frequence == "ANNUELLE":
            jour = None
            absent = rec.regle_jour_absent or "DERNIER_JOUR"
        else:
            jour = None
            absent = None
        return {
            "frequence": rec.frequence, "jour": jour, "absent": absent,
            "non_ouvre": rec.regle_jour_non_ouvre,
            "debut": debut.isoformat(),
            "fin": rec.date_fin.isoformat() if rec.date_fin else None,
        }

    def _sortie(self, s: Session, ligne: dict) -> PrevisionSortie:
        depot = PrevisionsRepository(s)
        devises = DeviseRepository(s).toutes()
        decimales = devises[ligne["devise_code"]].decimales

        def montant(valeur: int, code: str) -> Montant:
            return Montant(montant=ecrire_montant(valeur, devises[code].decimales), devise=code)

        montant_mineur = int(ligne["montant_mineur"])
        paye = depot.montant_paye(int(ligne["id"]))
        recurrence = None
        if ligne["recurrence_id"] is not None:
            rec = depot.recurrence_lire(int(ligne["recurrence_id"]))
            if rec is not None:
                recurrence = RecurrenceSortie(
                    id=int(rec["id"]), frequence=rec["frequence"],
                    jour_du_mois=rec["jour_du_mois"], regle_jour_absent=rec["regle_jour_absent"],
                    regle_jour_non_ouvre=rec["regle_jour_non_ouvre"],
                    date_debut=rec["date_debut"][:10], date_fin=(rec["date_fin"] or "")[:10] or None,
                    etat=rec["etat"],
                )
        frais = []
        for f in depot.frais_prevus(int(ligne["id"])):
            code_frais = f["devise_code"] or ligne["devise_code"]
            frais.append(FraisPrevuSortie(
                id=int(f["id"]), libelle=f["libelle"],
                montant_prevu=montant(int(f["montant_prevu_mineur"]), code_frais),
                montant_reel=(montant(int(f["montant_reel_mineur"]), code_frais)
                              if f["montant_reel_mineur"] is not None else None),
                depense_id=f["depense_id"],
            ))
        return PrevisionSortie(
            id=int(ligne["id"]), libelle=ligne["libelle"],
            montant=montant(montant_mineur, ligne["devise_code"]),
            estimation=bool(ligne["montant_estime"]), devise=ligne["devise_code"],
            categorie_id=int(ligne["categorie_id"]),
            compte_suggere_id=ligne["compte_suggere_id"],
            date_echeance=ligne["date_echeance"][:10],
            date_theorique=(ligne["date_theorique"] or "")[:10] or None,
            date_ajustee=(ligne["date_ajustee"] or "")[:10] or None,
            etat=ligne["etat"],
            date_report=(ligne["date_report"] or "")[:10] or None,
            montant_paye=montant(paye, ligne["devise_code"]),
            montant_restant=montant(max(0, montant_mineur - paye), ligne["devise_code"]),
            depassement=montant(max(0, paye - montant_mineur), ligne["devise_code"]),
            recurrence=recurrence, frais_prevus=frais,
        )

    # ---------- PRV-01 / PRV-03 ----------

    def lister(self, etat: str | None, du: date | None, au: date | None,
               limite: int | None, curseur: str | None) -> ListePrevisions:
        limite = verifier_limite(limite)
        apres = decoder_curseur(curseur, (str, int))
        if du is not None and au is not None and au < du:
            raise validation("La date de fin doit être postérieure ou égale à la date de début.", "au")
        with self.db.lecture() as s:
            depot = PrevisionsRepository(s)
            lignes = depot.lister(
                etat=etat, du=du.isoformat() if du else None, au=au.isoformat() if au else None,
                apres=apres, limite=limite + 1,
            )
            gardees, suivant = page(lignes, limite, lambda r: [depot.date_effective(r), int(r["id"])])
            return ListePrevisions(
                elements=[self._sortie(s, r) for r in gardees], curseur_suivant=suivant)

    def lire(self, prevision_id: int) -> PrevisionSortie:
        with self.db.lecture() as s:
            return self._sortie(s, self._charger(s, prevision_id))

    # ---------- PRV-02 ----------

    def creer(self, entree: PrevisionEntree) -> PrevisionSortie:
        with self.db.ecriture() as s:
            libelle = entree.libelle.strip()
            if not libelle:
                raise validation("Le libellé est requis.", "libelle")
            devise = self._devise(s, entree.devise)
            montant = lire_montant(entree.montant, devise.decimales)
            self._categorie(s, entree.categorie_id)
            self._compte_suggere(s, entree.compte_suggere_id)
            depot = PrevisionsRepository(s)
            recurrence_id = None
            echeance = entree.date_echeance
            theorique: date = entree.date_echeance
            ajustee: date = entree.date_echeance
            if entree.recurrence is not None:
                valeurs = self._recurrence_valeurs(entree.recurrence)
                debut = date.fromisoformat(valeurs["debut"])
                fin_rec = date.fromisoformat(valeurs["fin"]) if valeurs["fin"] else debut + timedelta(days=366 * 5)
                dates = dates_theoriques(
                    valeurs["frequence"], valeurs["jour"], valeurs["absent"], debut, debut, fin_rec)
                if not dates:
                    raise validation("Aucune occurrence ne peut être calculée pour cette récurrence.", "recurrence")
                theorique = dates[0]
                ajustee = ajuster_jour_non_ouvre(theorique, valeurs["non_ouvre"], self._jours_non_ouvres(s))
                echeance = theorique
                recurrence_id = depot.creer_recurrence(valeurs)
            pid = depot.creer_prevision({
                "libelle": libelle, "montant": montant,
                "estimation": 1 if entree.estimation else 0, "devise": entree.devise,
                "categorie": entree.categorie_id, "compte_suggere": entree.compte_suggere_id,
                "echeance": echeance.isoformat(), "theorique": theorique.isoformat(),
                "ajustee": ajustee.isoformat(), "recurrence": recurrence_id,
            })
            for frais in entree.frais_prevus or []:
                montant_frais = lire_montant(frais.montant, devise.decimales, "frais_prevus.montant", positif=False)
                depot.ajouter_frais(pid, frais.libelle.strip(), montant_frais, entree.devise)
            HistoriqueRepository(s).journaliser(
                "CREATION", "prevision", pid,
                nouvelle={"libelle": libelle, "montant_mineur": montant, "devise": entree.devise,
                          "date_echeance": echeance.isoformat(), "recurrence_id": recurrence_id})
            return self._sortie(s, depot.lire(pid))

    # ---------- PRV-04 ----------

    def modifier(self, prevision_id: int, entree: PrevisionModification) -> PrevisionSortie:
        with self.db.ecriture() as s:
            depot = PrevisionsRepository(s)
            prevision = self._charger(s, prevision_id)
            if prevision["etat"] not in ETATS_OUVERTS:
                raise ErreurMetier("ETAT_INVALIDE", "Une prévision réalisée ou annulée ne peut pas être modifiée.")
            if entree.recurrence is not None and entree.portee != "LES_SUIVANTES":
                raise validation("Un changement de récurrence exige portee=LES_SUIVANTES.", "recurrence")
            if entree.date_echeance is not None and entree.portee == "LES_SUIVANTES":
                raise validation("La date d'échéance ne se modifie que pour cette occurrence.", "date_echeance")
            if entree.portee == "LES_SUIVANTES" and prevision["recurrence_id"] is None:
                raise validation("LES_SUIVANTES exige une prévision issue d'une récurrence.", "portee")
            decimales = self._devise(s, prevision["devise_code"]).decimales
            nouveau_montant = (lire_montant(entree.montant, decimales)
                               if entree.montant is not None else None)
            if entree.categorie_id is not None:
                self._categorie(s, entree.categorie_id)
            if "compte_suggere_id" in entree.model_fields_set and entree.compte_suggere_id is not None:
                self._compte_suggere(s, entree.compte_suggere_id)

            cibles = [prevision]
            if entree.portee == "LES_SUIVANTES":
                seuil = (prevision["date_theorique"] or prevision["date_echeance"])[:10]
                cibles = [
                    l for l in depot.lignes_recurrence(int(prevision["recurrence_id"]))
                    if (l["date_theorique"] or l["date_echeance"])[:10] >= seuil
                    and l["etat"] in ETATS_OUVERTS
                ] or [prevision]

            if entree.recurrence is not None:
                defaut_debut = _date_iso(prevision["date_theorique"]) or _date_iso(prevision["date_echeance"])
                valeurs = self._recurrence_valeurs(entree.recurrence, defaut_debut)
                nouvelle_recurrence = depot.creer_recurrence(valeurs)
                for cible in cibles:
                    s.execute(text(
                        "UPDATE prevision SET recurrence_id = :rec WHERE id = :id"
                    ), {"rec": nouvelle_recurrence, "id": cible["id"]})

            compte_present = "compte_suggere_id" in entree.model_fields_set
            for cible in cibles:
                sets: list[str] = []
                params: dict = {"id": cible["id"]}
                if entree.libelle is not None:
                    sets.append("libelle = :libelle")
                    params["libelle"] = entree.libelle.strip()
                if nouveau_montant is not None:
                    sets.append("montant_mineur = :montant")
                    params["montant"] = nouveau_montant
                if entree.estimation is not None:
                    sets.append("montant_estime = :estimation")
                    params["estimation"] = 1 if entree.estimation else 0
                if entree.categorie_id is not None:
                    sets.append("categorie_id = :categorie")
                    params["categorie"] = entree.categorie_id
                if compte_present:
                    sets.append("compte_suggere_id = :compte")
                    params["compte"] = entree.compte_suggere_id
                if entree.date_echeance is not None:
                    sets.append("date_echeance = :echeance")
                    sets.append("date_ajustee = :echeance")
                    params["echeance"] = entree.date_echeance.isoformat()
                if sets:
                    s.execute(text(
                        f"UPDATE prevision SET {', '.join(sets)} WHERE id = :id"
                    ), params)
            HistoriqueRepository(s).journaliser(
                "MODIFICATION", "prevision", prevision_id,
                ancienne={"etat": prevision["etat"], "portee": entree.portee},
                nouvelle={"portee": entree.portee, "occurrences_concernees": len(cibles)})
            return self._sortie(s, depot.lire(prevision_id))

    # ---------- PRV-05 ----------

    def reporter(self, prevision_id: int, entree: ReportEntree) -> PrevisionSortie:
        with self.db.ecriture() as s:
            prevision = self._charger(s, prevision_id)
            if prevision["etat"] not in ETATS_OUVERTS:
                raise ErreurMetier("ETAT_INVALIDE", "Une prévision réalisée ou annulée ne peut pas être reportée.")
            effective = _date_iso(prevision["date_report"]) or _date_iso(prevision["date_ajustee"]) \
                or _date_iso(prevision["date_echeance"])
            if entree.date_report <= effective:
                raise validation("La date de report doit être postérieure à l'échéance actuelle.", "date_report")
            s.execute(text(
                "UPDATE prevision SET etat = 'REPORTEE', date_report = :report WHERE id = :id"
            ), {"report": entree.date_report.isoformat(), "id": prevision_id})
            HistoriqueRepository(s).journaliser(
                "MODIFICATION", "prevision", prevision_id,
                ancienne={"etat": prevision["etat"]},
                nouvelle={"etat": "REPORTEE", "date_report": entree.date_report.isoformat()})
            return self._sortie(s, PrevisionsRepository(s).lire(prevision_id))

    # ---------- PRV-06 / PRV-07 ----------

    def _recurrence_de(self, s: Session, prevision: dict) -> dict:
        if prevision["recurrence_id"] is None:
            raise ErreurMetier("ETAT_INVALIDE", "Cette prévision n'est pas issue d'une récurrence.")
        recurrence = PrevisionsRepository(s).recurrence_lire(int(prevision["recurrence_id"]))
        if recurrence is None:
            raise ErreurMetier("ETAT_INVALIDE", "La récurrence de cette prévision est introuvable.")
        return recurrence

    def suspendre(self, prevision_id: int) -> PrevisionSortie:
        return self._basculer_recurrence(prevision_id, "ACTIVE", "SUSPENDUE")

    def reprendre(self, prevision_id: int) -> PrevisionSortie:
        return self._basculer_recurrence(prevision_id, "SUSPENDUE", "ACTIVE")

    def _basculer_recurrence(self, prevision_id: int, attendu: str, nouveau: str) -> PrevisionSortie:
        with self.db.ecriture() as s:
            depot = PrevisionsRepository(s)
            prevision = self._charger(s, prevision_id)
            recurrence = self._recurrence_de(s, prevision)
            if recurrence["etat"] != attendu:
                raise ErreurMetier(
                    "ETAT_INVALIDE",
                    f"La récurrence est {recurrence['etat']} : seul un état {attendu} permet ce changement.",
                )
            s.execute(text(
                "UPDATE recurrence SET etat = :etat WHERE id = :id"
            ), {"etat": nouveau, "id": recurrence["id"]})
            HistoriqueRepository(s).journaliser(
                "MODIFICATION", "recurrence", int(recurrence["id"]),
                ancienne={"etat": recurrence["etat"]}, nouvelle={"etat": nouveau})
            return self._sortie(s, depot.lire(prevision_id))

    # ---------- PRV-08 ----------

    def annuler(self, prevision_id: int, entree: AnnulationEntree) -> PrevisionSortie:
        with self.db.ecriture() as s:
            depot = PrevisionsRepository(s)
            prevision = self._charger(s, prevision_id)
            if prevision["etat"] == "REALISEE":
                raise ErreurMetier("ETAT_INVALIDE", "Une prévision réalisée ne peut pas être annulée.")
            if prevision["etat"] == "ANNULEE":
                raise ErreurMetier("ETAT_INVALIDE", "Cette prévision est déjà annulée.")
            if entree.portee == "LES_SUIVANTES":
                if prevision["recurrence_id"] is None:
                    raise validation("LES_SUIVANTES exige une prévision issue d'une récurrence.", "portee")
                seuil = (prevision["date_theorique"] or prevision["date_echeance"])[:10]
                cibles = [
                    l for l in depot.lignes_recurrence(int(prevision["recurrence_id"]))
                    if (l["date_theorique"] or l["date_echeance"])[:10] >= seuil
                    and l["etat"] != "REALISEE"
                ]
                for cible in cibles:
                    s.execute(text(
                        "UPDATE prevision SET etat = 'ANNULEE' WHERE id = :id AND etat <> 'ANNULEE'"
                    ), {"id": cible["id"]})
                s.execute(text(
                    "UPDATE recurrence SET etat = 'ANNULEE' WHERE id = :id"
                ), {"id": prevision["recurrence_id"]})
            else:
                cibles = [prevision]
                s.execute(text(
                    "UPDATE prevision SET etat = 'ANNULEE' WHERE id = :id"
                ), {"id": prevision_id})
            HistoriqueRepository(s).journaliser(
                "ANNULATION", "prevision", prevision_id,
                ancienne={"etat": prevision["etat"]},
                nouvelle={"etat": "ANNULEE", "portee": entree.portee,
                          "occurrences_concernees": len(cibles)},
                motif=entree.motif)
            return self._sortie(s, depot.lire(prevision_id))

    # ---------- PRV-09 ----------

    def realiser(self, prevision_id: int, entree: RealisationEntree):
        saisie = ServiceSaisie(self.db, self.horloge)
        with self.db.ecriture() as s:
            depot = PrevisionsRepository(s)
            prevision = self._charger(s, prevision_id)
            if prevision["etat"] not in ETATS_OUVERTS:
                raise ErreurMetier("ETAT_INVALIDE", "Cette prévision ne peut plus être réalisée.")
            depense = DepenseEntree(
                compte_id=entree.compte_id, montant=entree.montant_reel,
                devise=entree.devise, date_operation=entree.date_operation,
                description=prevision["libelle"], categorie_id=int(prevision["categorie_id"]),
                nature=entree.nature, prevision_id=prevision_id,
                sources=entree.sources, taux=entree.taux,
            )
            operation_id = saisie.depense_dans_session(s, depense)
            if entree.frais:
                decimales_paiement = self._devise(s, entree.devise).decimales
                existants = depot.frais_prevus(prevision_id)
                utilises: set[int] = set()
                for frais in entree.frais:
                    reel = lire_montant(frais.montant_reel, decimales_paiement,
                                        "frais.montant_reel", positif=False)
                    correspondance = next(
                        (f for f in existants
                         if f["libelle"] == frais.libelle
                         and f["montant_reel_mineur"] is None and int(f["id"]) not in utilises),
                        None,
                    )
                    if correspondance is not None:
                        utilises.add(int(correspondance["id"]))
                        s.execute(text(
                            "UPDATE frais_prevu SET montant_reel_mineur = :reel, "
                            "devise_code = :devise, depense_id = :depense WHERE id = :id"
                        ), {"reel": reel, "devise": entree.devise,
                            "depense": operation_id, "id": correspondance["id"]})
                    else:
                        depot.ajouter_frais(prevision_id, frais.libelle.strip(), reel,
                                            entree.devise, montant_reel=reel,
                                            depense_id=operation_id)
            HistoriqueRepository(s).journaliser(
                "AUTRE", "prevision", prevision_id,
                nouvelle={"realisation_operation_id": operation_id})
            sortie = saisie._sortie(s, operation_id)
            sortie.previsions = [self._sortie(s, depot.lire(prevision_id)).model_dump(mode="json")]
            return sortie

    # ---------- PRV-10 / PRV-11 (UC-051, planificateur) ----------

    def occurrences(self, du: date, au: date) -> list[PrevisionSortie]:
        if au < du:
            raise validation("La date de fin doit être postérieure ou égale à la date de début.", "au")
        if (au - du).days > FENETRE_MAX_JOURS:
            raise validation(f"La fenêtre ne peut pas dépasser {FENETRE_MAX_JOURS} jours.", "au")
        with self.db.ecriture() as s:
            depot = PrevisionsRepository(s)
            jours_non_ouvres = self._jours_non_ouvres(s)
            a_creer: list[tuple[dict, date]] = []
            for rec in depot.recurrences_actives():
                ancre = _date_iso(rec["date_debut"])
                fen_debut = max(du, ancre)
                fen_fin = min(au, _date_iso(rec["date_fin"]) or au)
                if fen_fin < fen_debut:
                    continue
                for theorique in dates_theoriques(
                    rec["frequence"], rec["jour_du_mois"], rec["regle_jour_absent"],
                    ancre, fen_debut, fen_fin,
                ):
                    if not depot.occurrence_existante(int(rec["id"]), theorique.isoformat()):
                        a_creer.append((rec, theorique))
            if len(a_creer) > OCCURRENCES_MAX:
                raise validation(
                    f"Trop d'occurrences à générer ({len(a_creer)}) : réduisez la fenêtre "
                    f"(maximum {OCCURRENCES_MAX}).", "au")
            for rec, theorique in a_creer:
                lignes = depot.lignes_recurrence(int(rec["id"]))
                if not lignes:
                    continue
                avant = [l for l in lignes
                         if (l["date_theorique"] or l["date_echeance"])[:10] <= theorique.isoformat()]
                modele = avant[-1] if avant else lignes[0]
                ajustee = ajuster_jour_non_ouvre(theorique, rec["regle_jour_non_ouvre"], jours_non_ouvres)
                pid = depot.creer_prevision({
                    "libelle": modele["libelle"], "montant": int(modele["montant_mineur"]),
                    "estimation": int(modele["montant_estime"]), "devise": modele["devise_code"],
                    "categorie": int(modele["categorie_id"]), "compte_suggere": modele["compte_suggere_id"],
                    "echeance": theorique.isoformat(), "theorique": theorique.isoformat(),
                    "ajustee": ajustee.isoformat(), "recurrence": int(rec["id"]),
                })
                for frais in depot.frais_prevus(int(modele["id"])):
                    if frais["montant_reel_mineur"] is None:
                        depot.ajouter_frais(pid, frais["libelle"], int(frais["montant_prevu_mineur"]),
                                            frais["devise_code"] or modele["devise_code"])
                HistoriqueRepository(s).journaliser(
                    "CREATION", "prevision", pid,
                    nouvelle={"date_theorique": theorique.isoformat(),
                              "recurrence_id": int(rec["id"])},
                    motif="Occurrence générée (PRV-10)")
            lignes = depot.previsions_fenetre(du.isoformat(), au.isoformat())
            return [self._sortie(s, ligne) for ligne in lignes]

    def mise_a_jour_etats(self) -> MiseAJourEtatsSortie:
        aujourd_hui = self.horloge().date()
        with self.db.ecriture() as s:
            depot = PrevisionsRepository(s)
            ids = depot.en_retard_candidats(aujourd_hui.isoformat())
            for pid in ids:
                s.execute(text(
                    "UPDATE prevision SET etat = 'EN_RETARD' WHERE id = :id"
                ), {"id": pid})
                HistoriqueRepository(s).journaliser(
                    "MODIFICATION", "prevision", pid,
                    ancienne={"etat": "PREVUE/REPORTEE"},
                    nouvelle={"etat": "EN_RETARD", "date": aujourd_hui.isoformat()},
                    motif="Échéance dépassée (mise à jour automatique des états)")
            return MiseAJourEtatsSortie(mises_a_jour=len(ids))
