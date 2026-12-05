import threading
import time

import pytest

from app.core.errors import ErreurMetier
from app.core.idempotence import DUREE_RETENTION_S, MagasinIdempotence


class Horloge:
    def __init__(self) -> None:
        self.t = 1000.0

    def __call__(self) -> float:
        return self.t


def test_meme_cle_n_execute_qu_une_fois() -> None:
    m = MagasinIdempotence(Horloge())
    appels = []
    action = lambda: (appels.append(1), (201, {"id": 7}))[1]  # noqa: E731
    assert m.executer("POST /depenses", "k", "e1", action) == (201, {"id": 7})
    assert m.executer("POST /depenses", "k", "e1", action) == (201, {"id": 7})
    assert len(appels) == 1
    assert m.executer("POST /revenus", "k", "e1", action) == (201, {"id": 7})
    assert len(appels) == 2  # autre point d'entrée : autre portée


def test_meme_cle_autre_corps_refusee() -> None:
    m = MagasinIdempotence(Horloge())
    m.executer("p", "k", "e1", lambda: (201, {}))
    with pytest.raises(ErreurMetier) as e:
        m.executer("p", "k", "e2", lambda: (201, {}))
    assert e.value.code == "VALIDATION"


def test_erreur_non_memorisee() -> None:
    m = MagasinIdempotence(Horloge())
    def echoue():
        raise ErreurMetier("FONDS_INSUFFISANTS", "non")
    with pytest.raises(ErreurMetier):
        m.executer("p", "k", "e", echoue)
    assert m.executer("p", "k", "e", lambda: (201, {"ok": True})) == (201, {"ok": True})


def test_cle_expiree_apres_dix_minutes() -> None:
    h = Horloge()
    m = MagasinIdempotence(h)
    appels = []
    action = lambda: (appels.append(1), (201, {}))[1]  # noqa: E731
    m.executer("p", "c", "e", action)
    h.t += DUREE_RETENTION_S - 1
    m.executer("p", "c", "e", action)
    h.t += 2
    m.executer("p", "c", "e", action)
    assert len(appels) == 2


def test_requetes_simultanees_serialisees() -> None:
    m = MagasinIdempotence()
    appels = []
    def lente():
        appels.append(1)
        time.sleep(0.2)
        return 201, {"id": len(appels)}
    resultats = []
    fils = [threading.Thread(target=lambda: resultats.append(m.executer("p", "k", "e", lente))) for _ in range(5)]
    for f in fils:
        f.start()
    for f in fils:
        f.join()
    assert len(appels) == 1
    assert resultats == [(201, {"id": 1})] * 5


@pytest.mark.parametrize("cle", ["", "x" * 201])
def test_cle_invalide(cle: str) -> None:
    with pytest.raises(ErreurMetier):
        MagasinIdempotence().executer("p", cle, "e", lambda: (201, {}))


def test_echec_ne_laisse_aucun_verrou() -> None:
    m = MagasinIdempotence(Horloge())
    def echoue():
        raise ErreurMetier("VALIDATION", "non")
    for i in range(50):
        with pytest.raises(ErreurMetier):
            m.executer("p", f"k{i}", "e", echoue)
    assert m._verrous == {}  # sans nettoyage, une boucle de requêtes invalides ferait grossir le dictionnaire
