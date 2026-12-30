"""Accès aux comptes, à leurs devises, à leurs soldes (vue v_solde_compte) et mouvements."""
from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.models.comptes import Compte, CompteDevise


@dataclass(frozen=True)
class LigneMouvement:
    """Une ligne du relevé d'un compte : mouvement réel ou ouverture d'une devise."""
    nature: str            # MOUVEMENT ou OUVERTURE
    id: int                # id du mouvement, ou de la ligne compte_devise pour une ouverture
    operation_id: int | None
    type_operation: str | None
    date: str
    description: str | None
    montant_mineur: int
    devise_code: str
    statut: str
    rang: int              # 0 : ouverture, 1 : mouvement (départage à date égale)


# Ouvertures : chaque solde initial apparaît comme la première ligne datée de sa devise (INC-14).
_RELEVE = """
SELECT * FROM (
  SELECT 'MOUVEMENT' AS nature, m.id AS id, m.operation_id AS operation_id, o.type_operation AS type_operation,
         m.date_valeur AS date, o.description AS description, m.montant_mineur AS montant_mineur,
         m.devise_code AS devise_code, o.statut AS statut, 1 AS rang
  FROM mouvement_compte m JOIN operation o ON o.id = m.operation_id
  WHERE m.compte_id = :compte_id
  UNION ALL
  SELECT 'OUVERTURE', cd.id, NULL, NULL, substr(cd.cree_le, 1, 10), NULL, cd.solde_initial_mineur, cd.devise_code, 'ACTIVE', 0
  FROM compte_devise cd WHERE cd.compte_id = :compte_id
) AS releve
WHERE (CAST(:devise AS TEXT) IS NULL OR devise_code = :devise)
  AND substr(date, 1, 10) BETWEEN :debut AND :fin
  AND (CAST(:apres_date AS TEXT) IS NULL OR date < :apres_date
       OR (date = :apres_date AND (rang < :apres_rang OR (rang = :apres_rang AND id < :apres_id))))
ORDER BY date DESC, rang DESC, id DESC
LIMIT :limite
"""


class CompteRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def lire(self, compte_id: int) -> Compte | None:
        return self.s.get(Compte, compte_id)

    def nom_pris(self, nom: str, sauf_id: int | None = None) -> bool:
        # lower() de SQLite ne traite que l'ASCII : « Épargne » et « épargne » seraient distincts.
        cible = nom.casefold()
        return any(n.casefold() == cible for i, n in self.s.execute(select(Compte.id, Compte.nom)) if i != sauf_id)

    def lister(self, *, actif: bool | None, type_compte: str | None, apres_id: int | None, limite: int) -> list[Compte]:
        requete = select(Compte)
        if actif is not None:
            requete = requete.where(Compte.actif == int(actif))
        if type_compte is not None:
            requete = requete.where(Compte.type_compte == type_compte)
        if apres_id is not None:
            requete = requete.where(Compte.id < apres_id)
        # Tri par date de création décroissante ; l'id croît avec la date de création.
        return list(self.s.scalars(requete.order_by(Compte.id.desc()).limit(limite)))

    def creer(self, nom: str, type_compte: str, est_epargne: bool, devises: list[tuple[str, int]]) -> Compte:
        compte = Compte(nom=nom, type_compte=type_compte, est_epargne=int(est_epargne))
        self.s.add(compte)
        self.s.flush()
        for code, solde_initial in devises:
            self.s.add(CompteDevise(compte_id=compte.id, devise_code=code, solde_initial_mineur=solde_initial))
        self.s.flush()
        self.s.refresh(compte)  # est_epargne et cree_le viennent de la base (trigger D-08, défauts)
        return compte

    def ajouter_devise(self, compte: Compte, code: str, solde_initial: int) -> CompteDevise:
        ligne = CompteDevise(compte_id=compte.id, devise_code=code, solde_initial_mineur=solde_initial)
        self.s.add(ligne)
        self.s.flush()
        self.s.refresh(ligne)
        self.s.refresh(compte)
        return ligne

    def creer_source_initiale(self, compte_id: int, code: str, montant_mineur: int) -> None:
        if montant_mineur <= 0:
            return
        self.s.execute(text(
            "INSERT INTO source_financement "
            "(compte_id, operation_origine_id, nature_source, montant_total_mineur, devise_code, description) "
            "VALUES (:compte, NULL, 'AUTRE', :montant, :devise, 'Solde initial')"
        ), {"compte": compte_id, "montant": montant_mineur, "devise": code})

    def actualiser(self, compte: Compte) -> Compte:
        self.s.flush()
        self.s.refresh(compte)
        return compte

    def soldes(self, compte_ids: list[int]) -> dict[tuple[int, str], int]:
        if not compte_ids:
            return {}
        marqueurs = ", ".join(f":c{i}" for i in range(len(compte_ids)))
        lignes = self.s.execute(
            text(f"SELECT compte_id, devise_code, solde_mineur FROM v_solde_compte WHERE compte_id IN ({marqueurs})"),
            {f"c{i}": cid for i, cid in enumerate(compte_ids)},
        )
        return {(r.compte_id, r.devise_code): r.solde_mineur for r in lignes}

    def a_un_solde_non_nul(self, compte_id: int) -> bool:
        return self.s.execute(
            text("SELECT 1 FROM v_solde_compte WHERE compte_id = :id AND solde_mineur <> 0 LIMIT 1"), {"id": compte_id},
        ).first() is not None

    def finance_un_objectif_en_cours(self, compte_id: int) -> bool:
        return self.s.execute(
            text("SELECT 1 FROM objectif_epargne WHERE compte_epargne_id = :id AND statut = 'EN_COURS' LIMIT 1"),
            {"id": compte_id},
        ).first() is not None

    def releve(self, compte_id: int, *, devise: str | None, debut: str, fin: str,
               apres: list | None, limite: int) -> list[LigneMouvement]:
        apres_date, apres_rang, apres_id = apres if apres else (None, None, None)
        lignes = self.s.execute(text(_RELEVE), {
            "compte_id": compte_id, "devise": devise, "debut": debut, "fin": fin, "limite": limite,
            "apres_date": apres_date, "apres_rang": apres_rang, "apres_id": apres_id,
        })
        return [LigneMouvement(**r._mapping) for r in lignes]

    def patrimoine_par_devise(self) -> list[tuple[str, int]]:
        lignes = self.s.execute(text("SELECT devise_code, patrimoine_mineur FROM v_patrimoine_devise ORDER BY devise_code"))
        return [(r.devise_code, r.patrimoine_mineur) for r in lignes]
