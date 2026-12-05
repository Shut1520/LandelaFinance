# FinTrack — backend

API FastAPI locale (architecture V1.1). Python 3.12.

## Installation

```bash
py -3.12 -m venv .venv
.venv/Scripts/python -m pip install -r requirements-dev.txt
```

## Lancement (développement)

```bash
.venv/Scripts/python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- Données : `data/` par défaut (ignoré par Git), ou le dossier de `FINTRACK_DATA_DIR`.
- La base est créée au premier démarrage depuis `database/schema.sql` ; sa version est dans `PRAGMA user_version`.
- Documentation vivante : http://127.0.0.1:8000/docs

## Tests

```bash
.venv/Scripts/python -m pytest --cov=app
```

| Dossier | Contenu |
|---|---|
| `tests/schema` | `schema.sql` identique à celui du MLD, et ses 22 tests |
| `tests/unit` | Money, conversions, base de données, idempotence, services |
| `tests/api` | Routes : formats, erreurs, authentification |
| `tests/acceptation` | Scénarios des critères d'acceptation (`test_CA_XX_NN`) |

## Structure

`app/api/v1` (routes) → `app/services` (règles métier, transactions) → `app/repositories` (accès aux tables).
`app/core` : configuration, base, argent, erreurs, journaux, sécurité, idempotence.

`database/schema.sql` est une copie de `Documentations/03_Conception/2_MLD/schema.sql` ; un test vérifie qu'elles restent identiques.
