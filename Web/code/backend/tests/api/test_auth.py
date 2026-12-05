"""AUT-01 à AUT-06 et scénarios CA-AU-01 à CA-AU-06."""
from __future__ import annotations

import re

from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.core.auth import DELAI_INITIAL_S, ECHECS_TOLERES, NOM_COOKIE

MDP = "motdepasse-solide"
NOM = "emma"


class Horloge:
    def __init__(self) -> None:
        self.t = datetime(2026, 12, 5, 10, 0, 0, tzinfo=UTC)

    def __call__(self) -> datetime:
        return self.t

    def avancer(self, **kw) -> None:
        self.t += timedelta(**kw)


@pytest.fixture
def horloge(app) -> Horloge:
    h = Horloge()
    app.state.horloge = h
    return h


def creer_acces(client: TestClient) -> dict:
    r = client.post("/api/v1/auth/acces", json={"nom_utilisateur": NOM, "mot_de_passe": MDP})
    assert r.status_code == 201, r.text
    return r.json()


def test_premier_lancement_sans_acces(client: TestClient) -> None:
    assert client.get("/api/v1/auth/session").json() == {"connecte": False, "acces_existant": False}


def test_CA_AU_01_creer_acces(client: TestClient, app) -> None:
    corps = creer_acces(client)
    assert corps["connecte"] is True and corps["nom_utilisateur"] == NOM and corps["expire_apres_minutes"] == 15
    assert re.fullmatch(r"[A-HJKMNP-Z2-9]{4}(-[A-HJKMNP-Z2-9]{4}){3}", corps["code_recuperation"])  # 4 groupes de 4
    cookie = client.cookies.get(NOM_COOKIE)
    assert cookie
    with app.state.db.lecture() as s:
        mdp_hash, code_hash = s.execute(text("SELECT mot_de_passe_hash, code_recuperation_hash FROM utilisateur")).one()
    assert mdp_hash.startswith("$argon2id$") and MDP not in mdp_hash
    assert code_hash.startswith("$argon2id$") and corps["code_recuperation"] not in code_hash
    # une seule fois : l'état de session ne le renvoie jamais
    assert "code_recuperation" not in client.get("/api/v1/auth/session").json()


def test_cookie_httponly_samesite_strict(client: TestClient) -> None:
    r = client.post("/api/v1/auth/acces", json={"nom_utilisateur": NOM, "mot_de_passe": MDP})
    entete = r.headers["set-cookie"].lower()
    assert "httponly" in entete and "samesite=strict" in entete and "path=/" in entete


def test_CA_AU_01_mot_de_passe_trop_court(client: TestClient) -> None:
    r = client.post("/api/v1/auth/acces", json={"nom_utilisateur": NOM, "mot_de_passe": "court"})
    assert r.status_code == 422 and r.json()["code"] == "VALIDATION"
    assert client.get("/api/v1/auth/session").json()["acces_existant"] is False


def test_un_seul_acces(client: TestClient) -> None:
    creer_acces(client)
    r = client.post("/api/v1/auth/acces", json={"nom_utilisateur": "autre", "mot_de_passe": MDP})
    assert r.status_code == 409 and r.json()["code"] == "ACCES_EXISTANT"


def test_CA_AU_02_acces_protege(client: TestClient) -> None:
    creer_acces(client)
    client.cookies.clear()
    r = client.get("/api/v1/parametres")
    assert r.status_code == 401 and r.json()["code"] == "NON_AUTHENTIFIE"
    assert "devise_reference" not in r.text
    client.cookies.set(NOM_COOKIE, "jeton-invente")
    assert client.get("/api/v1/parametres").status_code == 401


def test_connexion_et_deconnexion(client: TestClient) -> None:
    creer_acces(client)
    client.cookies.clear()
    r = client.post("/api/v1/auth/connexion", json={"nom_utilisateur": NOM, "mot_de_passe": MDP})
    assert r.status_code == 200 and r.json()["connecte"] is True
    assert client.get("/api/v1/parametres").status_code == 200
    jeton = client.cookies.get(NOM_COOKIE)
    assert client.post("/api/v1/auth/deconnexion").status_code == 204
    client.cookies.set(NOM_COOKIE, jeton)  # l'ancien jeton ne vaut plus rien
    assert client.get("/api/v1/parametres").status_code == 401


def test_CA_AU_03_expiration_par_inactivite(client: TestClient, horloge: Horloge) -> None:
    creer_acces(client)
    horloge.avancer(minutes=14)
    assert client.get("/api/v1/parametres").status_code == 200  # activité rafraîchie
    horloge.avancer(minutes=14)
    assert client.get("/api/v1/parametres").status_code == 200
    horloge.avancer(minutes=16)
    r = client.get("/api/v1/parametres")
    assert r.status_code == 401 and r.json()["code"] == "NON_AUTHENTIFIE"
    assert client.get("/api/v1/auth/session").json()["connecte"] is False


def test_CA_AU_04_changer_mot_de_passe(client: TestClient) -> None:
    creer_acces(client)
    mauvais = client.post("/api/v1/auth/mot-de-passe", json={"mot_de_passe_actuel": "faux-mot-de-passe", "nouveau_mot_de_passe": "nouveau-solide-1"})
    assert mauvais.status_code == 401 and mauvais.json()["code"] == "IDENTIFIANTS_INVALIDES"
    bon = client.post("/api/v1/auth/mot-de-passe", json={"mot_de_passe_actuel": MDP, "nouveau_mot_de_passe": "nouveau-solide-1"})
    assert bon.status_code == 204
    assert client.get("/api/v1/parametres").status_code == 200  # la session courante reste ouverte
    client.cookies.clear()
    assert client.post("/api/v1/auth/connexion", json={"nom_utilisateur": NOM, "mot_de_passe": MDP}).status_code == 401
    assert client.post("/api/v1/auth/connexion", json={"nom_utilisateur": NOM, "mot_de_passe": "nouveau-solide-1"}).status_code == 200


def test_changer_mot_de_passe_ferme_les_autres_sessions(app, client: TestClient) -> None:
    creer_acces(client)
    with TestClient(app, base_url="http://127.0.0.1:8000") as autre:
        assert autre.post("/api/v1/auth/connexion", json={"nom_utilisateur": NOM, "mot_de_passe": MDP}).status_code == 200
        client.post("/api/v1/auth/mot-de-passe", json={"mot_de_passe_actuel": MDP, "nouveau_mot_de_passe": "nouveau-solide-1"})
        assert autre.get("/api/v1/parametres").status_code == 401


def test_CA_AU_05_delai_croissant(client: TestClient, horloge: Horloge, app, config) -> None:
    creer_acces(client)
    client.cookies.clear()
    faux = {"nom_utilisateur": NOM, "mot_de_passe": "mauvais-mot-de-passe"}
    for _ in range(ECHECS_TOLERES + 1):
        assert client.post("/api/v1/auth/connexion", json=faux).json()["code"] == "IDENTIFIANTS_INVALIDES"
    r = client.post("/api/v1/auth/connexion", json={"nom_utilisateur": NOM, "mot_de_passe": MDP})
    assert r.status_code == 429 and r.json()["details"]["attente_secondes"] == DELAI_INITIAL_S
    horloge.avancer(seconds=DELAI_INITIAL_S)
    assert client.post("/api/v1/auth/connexion", json=faux).status_code == 401  # 5e échec
    r = client.post("/api/v1/auth/connexion", json=faux)
    assert r.status_code == 429 and r.json()["details"]["attente_secondes"] == 2 * DELAI_INITIAL_S  # croissant
    horloge.avancer(seconds=2 * DELAI_INITIAL_S)
    assert client.post("/api/v1/auth/connexion", json={"nom_utilisateur": NOM, "mot_de_passe": MDP}).status_code == 200
    with app.state.db.lecture() as s:
        tentatives = s.execute(text("SELECT succes, delai_impose_sec FROM tentative_connexion ORDER BY id")).all()
    assert [t[0] for t in tentatives] == [0, 0, 0, 0, 0, 1]
    journal = (config.logs_dir / "fintrack.log").read_text(encoding="utf-8")
    assert "mauvais-mot-de-passe" not in journal and MDP not in journal and NOM not in journal


def test_mauvais_nom_compte_comme_echec(client: TestClient) -> None:
    creer_acces(client)
    r = client.post("/api/v1/auth/connexion", json={"nom_utilisateur": "inconnu", "mot_de_passe": MDP})
    assert r.status_code == 401 and r.json()["code"] == "IDENTIFIANTS_INVALIDES"


def test_CA_AU_06_recuperer_acces(client: TestClient) -> None:
    code = creer_acces(client)["code_recuperation"]
    client.cookies.clear()
    r = client.post("/api/v1/auth/recuperation", json={"code_recuperation": code.lower().replace("-", " "), "nouveau_mot_de_passe": "recupere-solide"})
    assert r.status_code == 200
    nouveau_code = r.json()["nouveau_code_recuperation"]
    assert nouveau_code != code
    assert client.post("/api/v1/auth/connexion", json={"nom_utilisateur": NOM, "mot_de_passe": "recupere-solide"}).status_code == 200
    # l'ancien code est invalidé
    r = client.post("/api/v1/auth/recuperation", json={"code_recuperation": code, "nouveau_mot_de_passe": "encore-autre-1"})
    assert r.status_code == 401


def test_recuperation_ferme_les_sessions_ouvertes(client: TestClient) -> None:
    code = creer_acces(client)["code_recuperation"]  # session ouverte par la création
    r = client.post("/api/v1/auth/recuperation", json={"code_recuperation": code, "nouveau_mot_de_passe": "recupere-solide"})
    assert r.status_code == 200
    assert client.get("/api/v1/parametres").status_code == 401


def test_recuperation_avec_mauvais_code(client: TestClient) -> None:
    creer_acces(client)
    r = client.post("/api/v1/auth/recuperation", json={"code_recuperation": "AAAA-BBBB-CCCC-DDDD", "nouveau_mot_de_passe": "recupere-solide"})
    assert r.status_code == 401 and r.json()["code"] == "IDENTIFIANTS_INVALIDES"
