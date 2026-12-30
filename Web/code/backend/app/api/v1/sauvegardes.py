"""Routes SAV-01 à SAV-06 et EXP-01/EXP-02 (sauvegardes, restaurations, exports)."""
from __future__ import annotations

from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Path, Query, Request
from fastapi.responses import FileResponse, JSONResponse, Response

from app.api import idempotence
from app.api.deps import get_config, get_db, get_idempotence
from app.core.config import Config
from app.core.database import BaseDonnees
from app.core.errors import ErreurMetier
from app.core.idempotence import MagasinIdempotence
from app.core.pagination import ENTIER_MAX
from app.schemas.sauvegardes import (
    ExecutionSauvegardeAutomatique,
    ListeRestaurations,
    ListeSauvegardes,
    RestaurationEntree,
    RestaurationSortie,
    SauvegardeSortie,
)
from app.services.exports_rapports import ServiceExportsRapports
from app.services.sauvegardes import ServiceSauvegardes

def exiger_sauvegardes_locales(config: Config = Depends(get_config)) -> None:
    if config.utilise_postgres:
        raise ErreurMetier(
            "FONCTION_INDISPONIBLE",
            "Les sauvegardes et restaurations depuis l’application sont réservées à la version SQLite.",
        )


router = APIRouter(prefix="/sauvegardes", tags=["sauvegardes"], dependencies=[Depends(exiger_sauvegardes_locales)])
restaurations_router = APIRouter(
    prefix="/restaurations", tags=["sauvegardes"], dependencies=[Depends(exiger_sauvegardes_locales)]
)
export_router = APIRouter(prefix="/export", tags=["sauvegardes"])

IdSauvegarde = Annotated[int, Path(ge=1, le=ENTIER_MAX)]
Periode = Literal["MOIS_COURANT", "MOIS_PRECEDENT", "SEMAINE", "ANNEE", "PERSONNALISEE"]
Magasin = Annotated[MagasinIdempotence, Depends(get_idempotence)]


def service(
    request: Request,
    db: BaseDonnees = Depends(get_db),
    config: Config = Depends(get_config),
) -> ServiceSauvegardes:
    return ServiceSauvegardes(db, request.app.state.horloge, config.sauvegardes_dir)


Service = Annotated[ServiceSauvegardes, Depends(service)]


@router.get("", response_model=ListeSauvegardes)
def lister(
    s: Service,
    limite: int | None = None,
    curseur: Annotated[str | None, Query(max_length=512)] = None,
) -> ListeSauvegardes:
    return s.lister(limite, curseur)


@router.post("", status_code=201, response_model=SauvegardeSortie, response_model_exclude_none=True)
def creer(
    s: Service,
    magasin: Magasin,
    cle: idempotence.CleIdempotence = None,
) -> JSONResponse:
    return idempotence.creer(magasin, "SAV-02", cle, (), lambda: s.creer("MANUELLE"))


@router.get("/{sauvegarde_id}/fichier")
def fichier(s: Service, sauvegarde_id: IdSauvegarde) -> FileResponse:
    chemin, fiche = s.chemin_verifie(sauvegarde_id)
    return FileResponse(
        chemin,
        media_type="application/octet-stream",
        filename=fiche.nom_fichier,
        headers={"X-Empreinte-SHA256": fiche.empreinte},
    )


@router.post("/automatique/execution", response_model=ExecutionSauvegardeAutomatique)
def automatique(s: Service) -> ExecutionSauvegardeAutomatique:
    return s.executer_automatique()


@restaurations_router.post("", status_code=201, response_model=RestaurationSortie)
def restaurer(corps: RestaurationEntree, s: Service) -> RestaurationSortie:
    return s.restaurer(corps.sauvegarde_id, corps.confirmation)


@restaurations_router.get("", response_model=ListeRestaurations)
def journal(
    s: Service,
    limite: int | None = None,
    curseur: Annotated[str | None, Query(max_length=512)] = None,
) -> ListeRestaurations:
    return s.restaurations(limite, curseur)


@export_router.get("/transactions.csv")
def exporter_transactions(
    s: Service,
    periode: Periode | None = None,
    debut: date | None = None,
    fin: date | None = None,
    compte_id: int | None = None,
    categorie_id: int | None = None,
    type_operation: str | None = None,
    statut: str | None = None,
) -> Response:
    contenu = s.exporter_csv(
        periode, debut, fin, compte_id, categorie_id, type_operation, statut,
    )
    return Response(
        content=contenu,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="transactions.csv"'},
    )


def service_exports(request: Request, db: BaseDonnees = Depends(get_db)) -> ServiceExportsRapports:
    return ServiceExportsRapports(db, request.app.state.horloge)


ExportsService = Annotated[ServiceExportsRapports, Depends(service_exports)]


@export_router.get("/rapport")
def exporter_rapport(
    s: ExportsService,
    rapport: Literal["MENSUEL", "ANNUEL", "TRANSACTIONS"],
    format_export: Literal["XLSX", "PDF"] = Query(alias="format"),
    mois: str | None = None,
    annee: Annotated[int | None, Query(ge=1, le=9999)] = None,
    periode: Periode | None = None,
    debut: date | None = None,
    fin: date | None = None,
    compte_id: int | None = None,
    categorie_id: int | None = None,
    type_operation: str | None = None,
    statut: str | None = None,
) -> Response:
    contenu, nom_fichier = s.exporter(
        rapport, format_export, mois, annee, periode, debut, fin,
        compte_id, categorie_id, type_operation, statut,
    )
    return Response(
        content=contenu,
        media_type="application/octet-stream",
        headers={"Content-Disposition": f'attachment; filename="{nom_fichier}"'},
    )
