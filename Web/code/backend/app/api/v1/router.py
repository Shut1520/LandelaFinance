"""Assemblage des routes /api/v1. Chaque ressource a son fichier.

Les routes protégées passent par exiger_session (EF-AU-002) ; seules certaines
routes de /auth sont publiques (contrat d'API : « public »).
"""
from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import exiger_session
from app.api.v1 import alertes, analyses, auth, budgets, categories, comptes, dettes, epargne, historique, parametres, previsions, rapports, saisie, saisie_avancee, sauvegardes, tableau, taux

PREFIXE = "/api/v1"

api_router = APIRouter(prefix=PREFIXE)
api_router.include_router(auth.router)

routes_protegees = APIRouter(dependencies=[Depends(exiger_session)])
routes_protegees.include_router(parametres.router)
routes_protegees.include_router(comptes.router)
routes_protegees.include_router(taux.router)
routes_protegees.include_router(epargne.router)
routes_protegees.include_router(dettes.router)
routes_protegees.include_router(budgets.router)
routes_protegees.include_router(alertes.router)
routes_protegees.include_router(alertes.notifications_router)
routes_protegees.include_router(categories.router)
routes_protegees.include_router(categories.depense_router)
routes_protegees.include_router(saisie.router)
# Avant `historique` : /operations/a-qualifier doit primer sur /operations/{operation_id}.
routes_protegees.include_router(saisie_avancee.router)
routes_protegees.include_router(historique.router)
routes_protegees.include_router(tableau.router)
routes_protegees.include_router(analyses.router)
routes_protegees.include_router(rapports.router)
routes_protegees.include_router(sauvegardes.router)
routes_protegees.include_router(sauvegardes.restaurations_router)
routes_protegees.include_router(sauvegardes.export_router)
routes_protegees.include_router(previsions.router)

api_router.include_router(routes_protegees)
