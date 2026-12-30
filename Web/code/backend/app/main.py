"""Point d'entrée de l'application FinTrack (AR-01, AR-02).

En développement : uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
"""
from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.api.v1.router import api_router
from app.core.beta import verifier_base_beta
from app.core.config import Config, charger_config
from app.core.database import Database
from app.core.database_postgres import DatabasePostgres
from app.core.frontend import installer_frontend
from app.core.gestion_erreurs import installer_gestion_erreurs
from app.core.idempotence import MagasinIdempotence
from app.core.logging import configurer_journaux
from app.core.securite import installer_securite
from app.services.auth import ServiceAuth
from app.services.planificateur import Planificateur
from app.utils.temps import maintenant_utc

VERSION_API = "1.6.0"


def create_app(config: Config | None = None) -> FastAPI:
    config = config or charger_config()

    @asynccontextmanager
    async def cycle_de_vie(app: FastAPI) -> AsyncIterator[None]:
        config.data_dir.mkdir(parents=True, exist_ok=True)
        configurer_journaux(config.logs_dir)
        db = Database(config.db_path) if config.database_url is None else DatabasePostgres(config.database_url)
        try:
            if isinstance(db, DatabasePostgres) and config.beta:
                verifier_base_beta(db, config.beta)
            db.initialiser()
            if config.beta and not ServiceAuth(db).etat(None).acces_existant:
                raise RuntimeError("Le compte bêta doit être provisionné avant le démarrage.")
            app.state.db = db
            # S-06 : les échéances dépassées passent en retard dès le démarrage (PRV-11).
            Planificateur(db, app.state.horloge).executer_sans_echo()
            yield
        finally:
            db.fermer()

    app = FastAPI(title="FinTrack API", version=VERSION_API, lifespan=cycle_de_vie)
    app.state.config = config
    app.state.idempotence = MagasinIdempotence()
    app.state.horloge = maintenant_utc  # remplaçable dans les tests (inactivité, délais)
    installer_gestion_erreurs(app)
    installer_securite(app, config)
    app.include_router(api_router)
    installer_frontend(app, config.frontend_dir)  # en dernier : ne masque aucune route de l'API
    return app


app = create_app()
