"""Schémas partagés du contrat d'API (Montant)."""
from __future__ import annotations

from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field

CodeDevise = Annotated[str, Field(pattern=r"^[A-Z]{3}$", examples=["USD"])]
TexteMontant = Annotated[str, Field(max_length=24, examples=["12.50"])]


class Montant(BaseModel):
    """Texte décimal à la précision de la devise : "12.50" (USD), "35000" (CDF)."""
    montant: str
    devise: str


class Entree(BaseModel):
    """Corps reçu : un champ inconnu (faute de frappe, solde à modifier) est refusé, pas ignoré."""
    model_config = ConfigDict(extra="forbid")
