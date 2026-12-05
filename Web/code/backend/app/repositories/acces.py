"""Accès aux tables utilisateur, session et tentative_connexion. Aucune règle métier."""
from __future__ import annotations

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.acces import SessionUtilisateur, TentativeConnexion, Utilisateur

ID_UTILISATEUR_UNIQUE = 1  # schema.sql : CHECK (id = 1), application mono-utilisateur


class UtilisateurRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def lire(self) -> Utilisateur | None:
        return self.s.get(Utilisateur, ID_UTILISATEUR_UNIQUE)

    def creer(self, nom: str, mot_de_passe_hash: str, code_hash: str) -> Utilisateur:
        u = Utilisateur(id=ID_UTILISATEUR_UNIQUE, nom_utilisateur=nom,
                        mot_de_passe_hash=mot_de_passe_hash, code_recuperation_hash=code_hash)
        self.s.add(u)
        self.s.flush()
        return u

    def changer_mot_de_passe(self, u: Utilisateur, mot_de_passe_hash: str) -> None:
        u.mot_de_passe_hash = mot_de_passe_hash
        self.s.flush()

    def changer_code(self, u: Utilisateur, code_hash: str) -> None:
        u.code_recuperation_hash = code_hash
        self.s.flush()


class SessionRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def ouvrir(self, utilisateur_id: int, jeton_hash: str, maintenant: str) -> SessionUtilisateur:
        su = SessionUtilisateur(utilisateur_id=utilisateur_id, jeton_hash=jeton_hash,
                                debut=maintenant, derniere_activite=maintenant, fin=None)
        self.s.add(su)
        self.s.flush()
        return su

    def ouverte_par_jeton(self, jeton_hash: str) -> SessionUtilisateur | None:
        return self.s.scalar(select(SessionUtilisateur).where(
            SessionUtilisateur.jeton_hash == jeton_hash, SessionUtilisateur.fin.is_(None)))

    def toucher(self, su: SessionUtilisateur, maintenant: str) -> None:
        su.derniere_activite = maintenant
        self.s.flush()

    def fermer(self, su: SessionUtilisateur, maintenant: str) -> None:
        su.fin = maintenant
        self.s.flush()

    def fermer_toutes(self, utilisateur_id: int, maintenant: str, sauf_id: int | None = None) -> None:
        requete = update(SessionUtilisateur).where(
            SessionUtilisateur.utilisateur_id == utilisateur_id, SessionUtilisateur.fin.is_(None))
        if sauf_id is not None:
            requete = requete.where(SessionUtilisateur.id != sauf_id)
        self.s.execute(requete.values(fin=maintenant).execution_options(synchronize_session="fetch"))


class TentativeRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def enregistrer(self, utilisateur_id: int | None, succes: bool, delai_s: int, maintenant: str) -> None:
        self.s.add(TentativeConnexion(utilisateur_id=utilisateur_id, date_heure=maintenant,
                                      succes=int(succes), delai_impose_sec=delai_s))
        self.s.flush()

    def echecs_depuis_dernier_succes(self) -> list[TentativeConnexion]:
        """Échecs consécutifs les plus récents, du plus récent au plus ancien."""
        dernier_succes = self.s.scalar(select(TentativeConnexion.id).where(TentativeConnexion.succes == 1)
                                       .order_by(TentativeConnexion.id.desc()).limit(1))
        requete = select(TentativeConnexion).where(TentativeConnexion.succes == 0)
        if dernier_succes is not None:
            requete = requete.where(TentativeConnexion.id > dernier_succes)
        return list(self.s.scalars(requete.order_by(TentativeConnexion.id.desc())))
