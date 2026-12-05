"""Accès aux tables parametre et devise."""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.referentiel import Devise, Parametre


class ParametreRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def lister(self) -> list[Parametre]:
        return list(self.s.scalars(select(Parametre).order_by(Parametre.cle)))

    def lire(self, cle: str) -> Parametre | None:
        return self.s.get(Parametre, cle)

    def modifier(self, p: Parametre, valeur: str) -> Parametre:
        p.valeur = valeur
        self.s.flush()
        self.s.refresh(p)  # modifie_le est mis à jour par le trigger trg_parametre_modifie
        return p


class DeviseRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def actives(self) -> list[Devise]:
        return list(self.s.scalars(select(Devise).where(Devise.active == 1).order_by(Devise.code)))

    def lire(self, code: str) -> Devise | None:
        return self.s.get(Devise, code)

    def toutes(self) -> dict[str, Devise]:
        return {d.code: d for d in self.s.scalars(select(Devise).order_by(Devise.code))}
