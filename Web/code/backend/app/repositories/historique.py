"""Écriture du journal d'historique (evenement_historique, écrit seulement)."""
from __future__ import annotations

import json
from typing import Any

from sqlalchemy.orm import Session

from app.models.historique import EvenementHistorique


def _json(valeur: dict[str, Any] | None) -> str | None:
    return None if valeur is None else json.dumps(valeur, ensure_ascii=False, sort_keys=True)


class HistoriqueRepository:
    def __init__(self, session: Session) -> None:
        self.s = session

    def journaliser(self, type_evenement: str, entite_type: str, entite_id: int, *,
                    ancienne: dict[str, Any] | None = None, nouvelle: dict[str, Any] | None = None,
                    motif: str | None = None) -> None:
        self.s.add(EvenementHistorique(
            type_evenement=type_evenement, entite_type=entite_type, entite_id=entite_id,
            ancienne_valeur=_json(ancienne), nouvelle_valeur=_json(nouvelle), motif=motif,
        ))
        self.s.flush()
