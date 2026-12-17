"""Point d'entrée de l'application FinTrack (AR-01, AR-02).

En développement : uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
"""
from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.api.v1.router import api_router
from app.core.config import Config, charger_config
from app.core.database import Database
from app.core.frontend import installer_frontend
from app.core.gestion_erreurs import installer_gestion_erreurs
from app.core.idempotence import MagasinIdempotence
from app.core.logging import configurer_journaux, journal
from app.core.securite import installer_securite
from app.services.planificateur import Planificateur
from app.utils.temps import maintenant_utc

VERSION_API = "1.6.0"


def create_app(config: Config | None = None) -> FastAPI:
    config = config or charger_config()

    @asynccontextmanager
    async def cycle_de_vie(app: FastAPI) -> AsyncIterator[None]:
        config.data_dir.mkdir(parents=True, exist_ok=True)
        configurer_journaux(config.logs_dir)
        if config.database_url is not None:
            journal().warning(
                "FINTRACK_DATABASE_URL est défini : le noyau PostgreSQL (M1) est disponible, "
                "mais le schéma et le basculement du moteur arrivent au module M2 ; SQLite reste utilisé pour l'instant."
            )
        db = Database(config.db_path)
        db.initialiser()
        app.state.db = db
        # S-06 : les échéances dépassées passent en retard dès le démarrage (PRV-11).
        Planificateur(db, app.state.horloge).executer_sans_echo()
        try:
            yield
        finally:
            db.fermer()

    app = FastAPI(title="FinTrack API", version=VERSION_API, lifespan=cycle_de_vie)
    app.state.config = config
    app.state.idempotence = MagasinIdempotence()
    app.state.horloge = maintenant_utc  # remplaçable dans les tests (inactivité, délais)
    installer_gestion_erreurs(app)
    installer_securite(app, config.origines_autorisees)
    app.include_router(api_router)
    installer_frontend(app, config.frontend_dir)  # en dernier : ne masque aucune route de l'API
    return app


app = create_app()
