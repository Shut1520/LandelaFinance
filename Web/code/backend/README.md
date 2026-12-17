# FinTrack — backend

API FastAPI locale (architecture V1.1). Python 3.12.

## Installation

```bash
py -3.12 -m venv .venv
.venv/Scripts/python -m pip install -r requirements-dev.txt
```

## PostgreSQL (version web, M0)

La version web cible **PostgreSQL uniquement**. M0 prépare l'infrastructure ; le
moteur de base sera branché au module M1 (SQLite reste utilisé en attendant).

```bash
docker compose up -d
.venv/Scripts/python scripts/verifier_postgres.py
```

- `FINTRACK_DATABASE_URL` : URL PostgreSQL (`postgresql+psycopg://...`), voir `.env.example`.
- `postgresql://` et `postgres://` sont normalisés vers le driver psycopg 3 ; tout autre moteur est refusé.
- Données applicatives (journaux, exports, sauvegardes) : `data/` ou `FINTRACK_DATA_DIR`, hors base.

### Noyau PostgreSQL (M1)

`app/core/database_postgres.py` fournit `DatabasePostgres` : moteur SQLAlchemy/psycopg 3,
transactions d'écriture et de lecture, table `schema_version` et application des scripts
`database/migrations_postgres/NNN_*.sql`. Le schéma PostgreSQL (`database/schema_postgres.sql`)
et le basculement de l'application arrivent au module M2 ; l'application utilise encore
SQLite en attendant.

- Tests sans serveur : `tests/unit/test_database_postgres.py`.
- Intégration sur une base **jetable** :

```bash
FINTRACK_TEST_DATABASE_URL=postgresql+psycopg://... .venv/Scripts/python -m pytest -m integration
```

## Lancement (développement)

```bash
.venv/Scripts/python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- Données : `data/` par défaut (ignoré par Git), ou le dossier de `FINTRACK_DATA_DIR`.
- En attendant M1, la base locale est encore créée depuis `database/schema.sql` (SQLite, `PRAGMA user_version`).
- Pour charger `.env` : ajouter `--env-file .env` à la commande uvicorn.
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
