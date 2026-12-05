"""Accès à taux_change : fixation (insertion seule) et historique."""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.taux import TauxChange


class TauxRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def courant(self, base: str, cible: str) -> TauxChange | None:
        """Dernier taux fixé pour la paire (même définition que la vue v_taux_courant)."""
        return self.s.scalar(
            select(TauxChange).where(TauxChange.devise_base == base, TauxChange.devise_cible == cible)
            .order_by(TauxChange.id.desc()).limit(1),
        )

    def fixer(self, base: str, cible: str, taux_x10000: int, ancien_x10000: int | None, motif: str | None) -> TauxChange:
        taux = TauxChange(devise_base=base, devise_cible=cible, taux_x10000=taux_x10000,
                          ancien_taux_x10000=ancien_x10000, motif=motif)
        self.s.add(taux)  # le trigger trg_taux_journal écrit l'événement FIXATION_TAUX
        self.s.flush()
        self.s.refresh(taux)
        return taux

    def historique(self, base: str, cible: str, *, debut: str, fin: str, apres_id: int | None, limite: int) -> list[TauxChange]:
        requete = select(TauxChange).where(
            TauxChange.devise_base == base, TauxChange.devise_cible == cible,
            TauxChange.fixe_le >= debut, TauxChange.fixe_le < fin,
        )
        if apres_id is not None:
            requete = requete.where(TauxChange.id < apres_id)
        return list(self.s.scalars(requete.order_by(TauxChange.id.desc()).limit(limite)))
