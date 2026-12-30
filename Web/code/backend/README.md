# FinTrack — backend

API FastAPI locale (architecture V1.1). Python 3.12.

## Installation

```bash
py -3.12 -m venv .venv
.venv/Scripts/python -m pip install -r requirements-dev.txt
```

## PostgreSQL (M2)

Avec `FINTRACK_DATABASE_URL`, FastAPI démarre sur PostgreSQL 16 ou ultérieur.
Sans cette variable, le mode local démarre sur SQLite. Le choix du moteur
s'applique à toute l'instance.

En développement, copier `.env.example` en `.env`, puis lancer :

```powershell
docker compose up -d
.\.venv\Scripts\python.exe -m uvicorn app.main:app --env-file .env --host 127.0.0.1 --port 8000
```

- Le script `database/schema_postgres.sql` initialise directement une base vide en v8.
  Les versions suivantes seront des scripts `database/migrations_postgres/NNN_*.sql`.
  Le suivi se fait dans `schema_version` et l’application refuse une version incompatible.
- Les écritures du même schéma sont sérialisées pour conserver les garanties du
  registre sous SQLite. Les lectures PostgreSQL conservent un instantané cohérent.
- Les exports CSV, PDF et XLSX s’appuient sur le moteur configuré. Les opérations
  de sauvegarde et restauration de fichiers sont réservées à SQLite. Les données
  PostgreSQL sont stockées par le serveur de base.
- M2 ne reprend pas les données d’un fichier SQLite existant. L’installation est
  mono-utilisateur. L’isolation des accès et des données par testeur, ainsi que les
  sauvegardes web, restent à traiter avant une bêta avec des données réelles.

Pour exécuter les tests PostgreSQL, utiliser une base de test jetable avec un rôle
autorisé à créer des schémas. Chaque test crée son propre schéma.

```powershell
$env:FINTRACK_TEST_DATABASE_URL = 'postgresql+psycopg://fintrack:fintrack@localhost:5432/fintrack_test'
.\.venv\Scripts\python.exe -m pytest -m integration
```

## Lancement (développement)

```bash
.venv/Scripts/python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- Données : `data/` par défaut (ignoré par Git), ou le dossier de `FINTRACK_DATA_DIR`.
- Sans URL PostgreSQL, la base locale est créée depuis `database/schema.sql` et migrée avec `PRAGMA user_version`.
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
