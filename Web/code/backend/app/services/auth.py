"""Règles d'accès : création, connexion, session, inactivité, délais, récupération (EF-AU-001 à 006)."""
from __future__ import annotations

import math
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta

from app.core import auth as secrets_acces
from app.core.database import BaseDonnees
from app.core.errors import ErreurMetier, validation
from app.core.logging import journal
from app.repositories.acces import SessionRepository, TentativeRepository, UtilisateurRepository
from app.repositories.parametres import ParametreRepository
from app.utils.temps import iso_utc, lire_iso_utc, maintenant_utc

INACTIVITE_DEFAUT_MIN = 15
RAFRAICHISSEMENT_ACTIVITE_S = 30  # évite une écriture à chaque requête rapprochée
LONGUEUR_MAX_NOM = 100


@dataclass(frozen=True)
class EtatSession:
    connecte: bool
    acces_existant: bool
    nom_utilisateur: str | None = None
    expire_apres_minutes: int | None = None


@dataclass(frozen=True)
class SessionCourante:
    utilisateur_id: int
    session_id: int


def _identifiants_invalides() -> ErreurMetier:
    return ErreurMetier("IDENTIFIANTS_INVALIDES", "Identifiants incorrects.")


def _non_authentifie() -> ErreurMetier:
    return ErreurMetier("NON_AUTHENTIFIE", "Votre session est terminée. Reconnectez-vous.")


def _valider_mot_de_passe(mdp: str, champ: str) -> None:
    if len(mdp) < secrets_acces.LONGUEUR_MIN_MOT_DE_PASSE:
        raise validation(f"Le mot de passe doit compter au moins {secrets_acces.LONGUEUR_MIN_MOT_DE_PASSE} caractères.",
                         champ, longueur_min=secrets_acces.LONGUEUR_MIN_MOT_DE_PASSE)


class ServiceAuth:
    def __init__(self, db: BaseDonnees, horloge: Callable[[], datetime] = maintenant_utc) -> None:
        self.db = db
        self.horloge = horloge

    # ---------- lecture ----------
    def _inactivite_minutes(self, s) -> int:  # noqa: ANN001
        p = ParametreRepository(s).lire("inactivite_minutes")
        return int(p.valeur) if p else INACTIVITE_DEFAUT_MIN

    def etat(self, jeton: str | None) -> EtatSession:
        with self.db.lecture() as s:
            u = UtilisateurRepository(s).lire()
            if u is None:
                return EtatSession(connecte=False, acces_existant=False)
            minutes = self._inactivite_minutes(s)
            su = SessionRepository(s).ouverte_par_jeton(secrets_acces.hacher_jeton(jeton)) if jeton else None
            connecte = su is not None and not self._expiree(su.derniere_activite, minutes)
            return EtatSession(connecte, True, u.nom_utilisateur if connecte else None, minutes)

    def _expiree(self, derniere_activite: str, minutes: int) -> bool:
        return self.horloge() - lire_iso_utc(derniere_activite) > timedelta(minutes=minutes)

    # ---------- création et connexion ----------
    def creer_acces(self, nom: str, mot_de_passe: str) -> tuple[EtatSession, str, str]:
        nom = nom.strip()
        if not nom or len(nom) > LONGUEUR_MAX_NOM:
            raise validation("Le nom d'utilisateur est obligatoire (100 caractères au plus).", "nom_utilisateur")
        _valider_mot_de_passe(mot_de_passe, "mot_de_passe")
        code = secrets_acces.nouveau_code_recuperation()
        jeton = secrets_acces.nouveau_jeton()
        maintenant = iso_utc(self.horloge())
        with self.db.ecriture() as s:
            utilisateurs = UtilisateurRepository(s)
            if utilisateurs.lire() is not None:
                raise ErreurMetier("ACCES_EXISTANT", "Un accès existe déjà pour cette application.")
            u = utilisateurs.creer(nom, secrets_acces.hacher_secret(mot_de_passe), secrets_acces.hacher_secret(code))
            SessionRepository(s).ouvrir(u.id, secrets_acces.hacher_jeton(jeton), maintenant)
            minutes = self._inactivite_minutes(s)
        journal().info("Accès créé")
        return EtatSession(True, True, nom, minutes), jeton, code

    def _attente_imposee(self, s, maintenant: datetime) -> int:  # noqa: ANN001
        echecs = TentativeRepository(s).echecs_depuis_dernier_succes()
        delai = secrets_acces.delai_pour_echecs(len(echecs))
        if delai == 0:
            return 0
        fin = lire_iso_utc(echecs[0].date_heure) + timedelta(seconds=delai)
        return max(0, math.ceil((fin - maintenant).total_seconds()))

    def _refuser_si_delai(self, s, maintenant: datetime) -> None:  # noqa: ANN001
        attente = self._attente_imposee(s, maintenant)
        if attente > 0:
            raise ErreurMetier("DELAI_IMPOSE", "Trop d'essais infructueux. Patientez avant de réessayer.",
                               {"attente_secondes": attente})

    def _enregistrer_echec(self, s, utilisateur_id: int | None, maintenant: datetime) -> None:  # noqa: ANN001
        tentatives = TentativeRepository(s)
        delai = secrets_acces.delai_pour_echecs(len(tentatives.echecs_depuis_dernier_succes()) + 1)
        tentatives.enregistrer(utilisateur_id, False, delai, iso_utc(maintenant))
        journal().warning("Tentative d'accès refusée (délai imposé : %ss)", delai)

    def connecter(self, nom: str, mot_de_passe: str) -> tuple[EtatSession, str]:
        maintenant = self.horloge()
        jeton = secrets_acces.nouveau_jeton()
        with self.db.ecriture() as s:
            self._refuser_si_delai(s, maintenant)
            u = UtilisateurRepository(s).lire()
            nom_ok = u is not None and u.nom_utilisateur == nom.strip()
            mdp_ok = secrets_acces.verifier_secret(u.mot_de_passe_hash if u else None, mot_de_passe)
            if not (nom_ok and mdp_ok):
                self._enregistrer_echec(s, u.id if u else None, maintenant)
                echec = True
            else:
                echec = False
                TentativeRepository(s).enregistrer(u.id, True, 0, iso_utc(maintenant))
                SessionRepository(s).ouvrir(u.id, secrets_acces.hacher_jeton(jeton), iso_utc(maintenant))
                minutes = self._inactivite_minutes(s)
        if echec:  # levée après la validation : la tentative échouée reste enregistrée
            raise _identifiants_invalides()
        return EtatSession(True, True, u.nom_utilisateur, minutes), jeton

    # ---------- session ----------
    def verifier(self, jeton: str | None) -> SessionCourante:
        """Session valide, ou NON_AUTHENTIFIE. Une session inactive trop longtemps est fermée."""
        if not jeton:
            raise _non_authentifie()
        maintenant = self.horloge()
        with self.db.ecriture() as s:
            sessions = SessionRepository(s)
            su = sessions.ouverte_par_jeton(secrets_acces.hacher_jeton(jeton))
            valide = su is not None and not self._expiree(su.derniere_activite, self._inactivite_minutes(s))
            if su is not None and not valide:
                sessions.fermer(su, iso_utc(maintenant))  # validée avant le refus
            if valide:
                ecoule = (maintenant - lire_iso_utc(su.derniere_activite)).total_seconds()
                if ecoule >= RAFRAICHISSEMENT_ACTIVITE_S:
                    sessions.toucher(su, iso_utc(maintenant))
                courante = SessionCourante(su.utilisateur_id, su.id)
        if not valide:
            raise _non_authentifie()
        return courante

    def deconnecter(self, jeton: str | None) -> None:
        if not jeton:
            return
        with self.db.ecriture() as s:
            sessions = SessionRepository(s)
            su = sessions.ouverte_par_jeton(secrets_acces.hacher_jeton(jeton))
            if su is not None:
                sessions.fermer(su, iso_utc(self.horloge()))

    # ---------- mot de passe et récupération ----------
    def changer_mot_de_passe(self, courante: SessionCourante, actuel: str, nouveau: str) -> None:
        _valider_mot_de_passe(nouveau, "nouveau_mot_de_passe")
        with self.db.ecriture() as s:
            utilisateurs = UtilisateurRepository(s)
            u = utilisateurs.lire()
            if u is None or not secrets_acces.verifier_secret(u.mot_de_passe_hash, actuel):
                raise _identifiants_invalides()
            utilisateurs.changer_mot_de_passe(u, secrets_acces.hacher_secret(nouveau))
            SessionRepository(s).fermer_toutes(u.id, iso_utc(self.horloge()), sauf_id=courante.session_id)
        journal().info("Mot de passe changé ; autres sessions fermées")

    def recuperer(self, code: str, nouveau: str) -> str:
        _valider_mot_de_passe(nouveau, "nouveau_mot_de_passe")
        maintenant = self.horloge()
        nouveau_code = secrets_acces.nouveau_code_recuperation()
        with self.db.ecriture() as s:
            self._refuser_si_delai(s, maintenant)
            utilisateurs = UtilisateurRepository(s)
            u = utilisateurs.lire()
            code_ok = secrets_acces.verifier_secret(
                u.code_recuperation_hash if u else None, secrets_acces.normaliser_code_recuperation(code))
            if not code_ok:
                self._enregistrer_echec(s, u.id if u else None, maintenant)
            else:
                TentativeRepository(s).enregistrer(u.id, True, 0, iso_utc(maintenant))
                utilisateurs.changer_mot_de_passe(u, secrets_acces.hacher_secret(nouveau))
                utilisateurs.changer_code(u, secrets_acces.hacher_secret(nouveau_code))
                SessionRepository(s).fermer_toutes(u.id, iso_utc(maintenant))
        if not code_ok:
            raise _identifiants_invalides()
        journal().info("Accès récupéré ; ancien code invalidé")
        return nouveau_code
