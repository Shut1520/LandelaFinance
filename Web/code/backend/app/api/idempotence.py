"""Application de l'en-tête Idempotency-Key aux routes de création (AR-14, contrat : 128 caractères au plus)."""
from __future__ import annotations

import hashlib
import json
from collections.abc import Callable
from typing import Annotated

from fastapi import Header
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from app.core.idempotence import MagasinIdempotence

CleIdempotence = Annotated[str | None, Header(alias="Idempotency-Key", max_length=128)]


def empreinte(*parties: object) -> str:
    """Empreinte stable du point d'entrée et du corps : la même clé avec un autre corps est refusée."""
    brut = json.dumps(parties, sort_keys=True, default=lambda o: o.model_dump(mode="json"), ensure_ascii=False)
    return hashlib.sha256(brut.encode("utf-8")).hexdigest()


def creer(magasin: MagasinIdempotence, portee: str, cle: str | None, corps: tuple,
          action: Callable[[], BaseModel]) -> JSONResponse:
    """Exécute la création (201) une seule fois par clé ; sans clé, l'exécute simplement.
    Les champs vides sont omis, comme sur les autres routes (le contrat ne les déclare pas nullables)."""
    def produire() -> tuple[int, object]:
        return 201, action().model_dump(mode="json", exclude_none=True)

    statut, contenu = produire() if cle is None else magasin.executer(portee, cle, empreinte(portee, *corps), produire)
    return JSONResponse(status_code=statut, content=contenu)
