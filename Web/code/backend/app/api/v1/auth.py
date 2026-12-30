"""Routes /auth (AUT-01 à AUT-06). Publiques sauf la déconnexion et le changement de mot de passe."""
from __future__ import annotations

from dataclasses import asdict

from fastapi import APIRouter, Depends, Request, Response, status

from app.api.deps import exiger_session, get_config, get_service_auth
from app.core.config import Config
from app.core.errors import ErreurMetier
from app.schemas.auth import (
    AccesEntree, AccesSortie, ConnexionEntree, MotDePasseEntree, RecuperationEntree, RecuperationSortie, SessionSortie,
)
from app.services.auth import ServiceAuth, SessionCourante

router = APIRouter(prefix="/auth", tags=["auth"])
SANS_NULS = {"response_model_exclude_none": True}


def _deposer_cookie(reponse: Response, jeton: str, config: Config) -> None:
    reponse.set_cookie(config.nom_cookie, jeton, httponly=True, samesite="strict", secure=config.cookie_secure, path="/")


@router.post("/acces", status_code=status.HTTP_201_CREATED, response_model=AccesSortie, **SANS_NULS)
def creer_acces(corps: AccesEntree, reponse: Response, service: ServiceAuth = Depends(get_service_auth),
                config: Config = Depends(get_config)) -> AccesSortie:
    if config.beta:
        raise ErreurMetier("REQUETE_REFUSEE", "L’accès bêta est provisionné par l’administrateur.")
    etat, jeton, code = service.creer_acces(corps.nom_utilisateur, corps.mot_de_passe)
    _deposer_cookie(reponse, jeton, config)
    return AccesSortie(**asdict(etat), code_recuperation=code)


@router.post("/connexion", response_model=SessionSortie, **SANS_NULS)
def connecter(corps: ConnexionEntree, reponse: Response, service: ServiceAuth = Depends(get_service_auth),
              config: Config = Depends(get_config)) -> SessionSortie:
    etat, jeton = service.connecter(corps.nom_utilisateur, corps.mot_de_passe)
    _deposer_cookie(reponse, jeton, config)
    return SessionSortie(**asdict(etat))


@router.post("/deconnexion", status_code=status.HTTP_204_NO_CONTENT)
def deconnecter(request: Request, _courante: SessionCourante = Depends(exiger_session),
                service: ServiceAuth = Depends(get_service_auth), config: Config = Depends(get_config)) -> Response:
    service.deconnecter(request.cookies.get(config.nom_cookie))
    reponse = Response(status_code=status.HTTP_204_NO_CONTENT)
    reponse.delete_cookie(config.nom_cookie, path="/", httponly=True, samesite="strict", secure=config.cookie_secure)
    return reponse


@router.get("/session", response_model=SessionSortie, **SANS_NULS)
def lire_session(request: Request, service: ServiceAuth = Depends(get_service_auth),
                 config: Config = Depends(get_config)) -> SessionSortie:
    return SessionSortie(**asdict(service.etat(request.cookies.get(config.nom_cookie))))


@router.post("/mot-de-passe", status_code=status.HTTP_204_NO_CONTENT)
def changer_mot_de_passe(corps: MotDePasseEntree, courante: SessionCourante = Depends(exiger_session),
                         service: ServiceAuth = Depends(get_service_auth)) -> Response:
    service.changer_mot_de_passe(courante, corps.mot_de_passe_actuel, corps.nouveau_mot_de_passe)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/recuperation", response_model=RecuperationSortie)
def recuperer(corps: RecuperationEntree, service: ServiceAuth = Depends(get_service_auth)) -> RecuperationSortie:
    return RecuperationSortie(nouveau_code_recuperation=service.recuperer(corps.code_recuperation, corps.nouveau_mot_de_passe))
