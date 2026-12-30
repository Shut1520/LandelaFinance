"""Taux de change USD/CDF et conversions (FXR-01 à FXR-04 ; UC-007 à UC-009).

Le taux est toujours fixé par l'utilisateur (EF-FX-004). Chaque fixation s'ajoute à
l'historique ; le motif est obligatoire dès qu'un taux existe (EF-FX-005, MOTIF_REQUIS).
"""
from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, datetime

from sqlalchemy.orm import Session

from app.core import periodes
from app.core.database import BaseDonnees
from app.core.errors import ErreurMetier, validation
from app.core.money import convertir, ecrire_montant, ecrire_taux, lire_montant, lire_taux
from app.core.pagination import decoder_curseur, page, verifier_limite
from app.models.taux import TauxChange
from app.repositories.parametres import DeviseRepository, ParametreRepository
from app.repositories.taux import TauxRepository
from app.schemas.communs import Montant
from app.schemas.taux import ConversionSortie, ListeTaux, TauxSortie

PAIRE = ("USD", "CDF")  # 1 USD = taux CDF (contrat : « taux USD/CDF »)


def taux_non_initialise() -> ErreurMetier:
    return ErreurMetier("TAUX_NON_INITIALISE", "Aucun taux USD/CDF n'est encore fixé : fixez-le avant toute conversion.")


def vers_sortie(t: TauxChange) -> TauxSortie:
    return TauxSortie(
        id=t.id, devise_base=t.devise_base, devise_cible=t.devise_cible, taux=ecrire_taux(t.taux_x10000),
        ancien_taux=None if t.ancien_taux_x10000 is None else ecrire_taux(t.ancien_taux_x10000),
        fixe_le=t.fixe_le, motif=t.motif,
    )


@dataclass(frozen=True)
class Conversion:
    montant_cible_mineur: int
    taux_x10000: int
    taux: TauxChange | None  # None pour un taux ponctuel


def convertir_montant(s: Session, montant_mineur: int, source: str, cible: str,
                      taux_ponctuel_x10000: int | None = None) -> Conversion:
    """Conversion entre les deux devises de la paire, arrondi demi supérieur (EF-FX-008).

    Un montant négatif (solde débiteur) est converti en valeur absolue, puis son signe est rétabli.
    """
    if {source, cible} != set(PAIRE):
        raise validation("Seule la paire USD/CDF est gérée.", "devise_cible")
    decimales = {code: d.decimales for code, d in DeviseRepository(s).toutes().items()}
    if taux_ponctuel_x10000 is not None:
        x, taux = taux_ponctuel_x10000, None
    else:
        taux = TauxRepository(s).courant(*PAIRE)
        if taux is None:
            raise taux_non_initialise()
        x = taux.taux_x10000
    signe = -1 if montant_mineur < 0 else 1
    resultat = convertir(abs(montant_mineur), decimales[source], decimales[cible], source == PAIRE[0], x)
    return Conversion(signe * resultat, x, taux)


class ServiceTaux:
    def __init__(self, db: BaseDonnees, horloge: Callable[[], datetime]) -> None:
        self.db = db
        self.horloge = horloge

    def courant(self) -> TauxSortie:
        with self.db.lecture() as s:
            taux = TauxRepository(s).courant(*PAIRE)
            if taux is None:
                raise taux_non_initialise()
            return vers_sortie(taux)

    def fixer(self, texte_taux: str, motif: str | None) -> TauxSortie:
        valeur = lire_taux(texte_taux)
        motif = (motif or "").strip() or None
        with self.db.ecriture() as s:
            depot = TauxRepository(s)
            actuel = depot.courant(*PAIRE)
            if actuel is not None and motif is None:
                raise ErreurMetier("MOTIF_REQUIS", "Indiquez le motif du changement de taux : sans lui, le changement n'est pas enregistré.",
                                   {"champ": "motif"})
            nouveau = depot.fixer(*PAIRE, valeur, None if actuel is None else actuel.taux_x10000, motif)
            return vers_sortie(nouveau)

    def historique(self, *, periode: str | None, debut: date | None, fin: date | None,
                   limite: int | None, curseur: str | None) -> ListeTaux:
        limite = verifier_limite(limite)
        apres = decoder_curseur(curseur, (int,))
        with self.db.lecture() as s:
            choisie = periodes.periode_choisie(periode, ParametreRepository(s).lire("periode_defaut").valeur, debut, fin)
            premier, dernier = periodes.bornes(choisie, self.horloge().date(), debut, fin)
            lignes = TauxRepository(s).historique(
                *PAIRE, debut=premier.isoformat(), fin=dernier.isoformat() + "~",  # "~" suit tout horodatage du jour (sans débordement au 31/12/9999)
                apres_id=None if apres is None else apres[0], limite=limite + 1,
            )
            gardees, suivant = page(lignes, limite, lambda t: [t.id])
            return ListeTaux(elements=[vers_sortie(t) for t in gardees], curseur_suivant=suivant)

    def simuler(self, montant: str, source: str, cible: str, taux: str | None) -> ConversionSortie:
        """FXR-04 : aucune écriture."""
        if source == cible:
            raise validation("Les deux devises doivent être différentes.", "devise_cible")
        ponctuel = None if taux is None else lire_taux(taux)
        with self.db.lecture() as s:
            devises = DeviseRepository(s).toutes()
            for champ, code in (("devise_source", source), ("devise_cible", cible)):
                if code not in devises or not devises[code].active:
                    raise validation("Devise inconnue ou inactive.", champ)
            montant_mineur = lire_montant(montant, devises[source].decimales, positif=False)
            resultat = convertir_montant(s, montant_mineur, source, cible, ponctuel)
            return ConversionSortie(
                source=Montant(montant=ecrire_montant(montant_mineur, devises[source].decimales), devise=source),
                cible=Montant(montant=ecrire_montant(resultat.montant_cible_mineur, devises[cible].decimales), devise=cible),
                taux=ecrire_taux(resultat.taux_x10000),
                origine_taux="COURANT" if resultat.taux is not None else "PONCTUEL",
                taux_change_id=None if resultat.taux is None else resultat.taux.id,
            )
