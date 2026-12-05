from app.core.idempotence import DUREE_RETENTION_S, MagasinIdempotence


class Horloge:
    def __init__(self) -> None:
        self.t = 1000.0

    def __call__(self) -> float:
        return self.t


def test_meme_cle_renvoie_le_resultat_memorise() -> None:
    h = Horloge()
    m = MagasinIdempotence(h)
    m.memoriser("POST /api/v1/depenses", "cle-1", 201, {"id": 7})
    r = m.lire("POST /api/v1/depenses", "cle-1")
    assert r is not None and r.statut == 201 and r.corps == {"id": 7}
    assert m.lire("POST /api/v1/revenus", "cle-1") is None


def test_cle_expiree_apres_dix_minutes() -> None:
    h = Horloge()
    m = MagasinIdempotence(h)
    m.memoriser("p", "c", 201, {})
    h.t += DUREE_RETENTION_S - 1
    assert m.lire("p", "c") is not None
    h.t += 2
    assert m.lire("p", "c") is None
