"""Configuration et journal des notifications externes (ALE-04, ALE-05)."""
from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.orm import Session


class NotificationsRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def lire_config(self) -> dict | None:
        r = self.s.execute(text(
            "SELECT canal, actif, destination FROM notification_externe_config WHERE id=1"
        )).mappings().first()
        return None if r is None else dict(r)

    def enregistrer_config(self, canal: str | None, actif: bool, destination: str | None, maintenant: str) -> None:
        self.s.execute(text(
            "INSERT INTO notification_externe_config (id, canal, actif, destination, modifie_le) "
            "VALUES (1, :canal, :actif, :destination, :maintenant) "
            "ON CONFLICT(id) DO UPDATE SET canal=excluded.canal, actif=excluded.actif, "
            "destination=excluded.destination, "
            "modifie_le=excluded.modifie_le"
        ), {"canal": canal, "actif": 1 if actif else 0, "destination": destination, "maintenant": maintenant})

    def existe_notification(self, alerte_id: int) -> bool:
        r = self.s.execute(text(
            "SELECT 1 FROM notification_externe WHERE alerte_id=:alerte LIMIT 1"
        ), {"alerte": alerte_id}).first()
        return r is not None

    def creer_notification(
        self, alerte_id: int, canal: str, destination: str, statut: str, raison: str | None,
    ) -> int:
        r = self.s.execute(text(
            "INSERT INTO notification_externe (alerte_id, canal, destination, statut, raison) "
            "VALUES (:alerte, :canal, :destination, :statut, :raison) RETURNING id"
        ), {
            "alerte": alerte_id, "canal": canal, "destination": destination,
            "statut": statut, "raison": raison,
        })
        return int(r.scalar_one())

    def dernieres(self, limite: int) -> list[dict]:
        return [dict(r) for r in self.s.execute(text(
            "SELECT id, alerte_id, canal, destination, statut, raison, cree_le "
            "FROM notification_externe ORDER BY id DESC LIMIT :limite"
        ), {"limite": limite}).mappings()]
