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
  mono-utilisateur. Pour la bêta, chaque testeur a sa propre instance et sa
  propre base. La sauvegarde et la restauration web restent nécessaires avant
  de collecter des données réelles.

Pour exécuter les tests PostgreSQL, utiliser une base de test jetable avec un rôle
autorisé à créer des schémas. Chaque test crée son propre schéma.

```powershell
$env:FINTRACK_TEST_DATABASE_URL = 'postgresql+psycopg://fintrack:fintrack@localhost:5432/fintrack_test'
.\.venv\Scripts\python.exe -m pytest -m integration
```

## Instances privées de la bêta

Déployer un service FastAPI et un hôte HTTPS distincts par testeur. Par exemple,
`FINTRACK_BETA_ID=alice` implique une base et un rôle de connexion
`fintrack_beta_alice`. Chaque rôle est propriétaire de sa base. La base ne
donne aucun droit de connexion aux autres rôles ordinaires. L’administrateur
PostgreSQL reste un rôle d’exploitation de confiance.

Sur une machine d’administration, renseigner les variables d’exemple ci-dessous
avec un mot de passe de rôle généré aléatoirement, d’au moins 24 caractères.
Encoder les caractères réservés dans l’URL PostgreSQL.

```powershell
$env:FINTRACK_BETA_ID = 'alice'
$env:FINTRACK_BETA_ORIGIN = 'https://alice.beta.example'
$env:FINTRACK_DATABASE_URL = 'postgresql+psycopg://fintrack_beta_alice:MOT_DE_PASSE_DU_ROLE@serveur/fintrack_beta_alice'
$env:FINTRACK_BETA_ADMIN_URL = 'postgresql+psycopg://administrateur:SECRET@serveur/postgres'
.\.venv\Scripts\python.exe -m scripts.provisionner_testeur base
.\.venv\Scripts\python.exe -m scripts.provisionner_testeur acces alice
```

La commande de création exige des droits d’administration PostgreSQL. Elle
refuse de remplacer un rôle ou une base existants. Si la base existe avant que
ses droits aient été finalisés, elle reste fermée. Pour un hébergeur qui ne
permet pas ces opérations par SQL, l’administrateur doit fournir une base et
un rôle satisfaisant les mêmes vérifications. Configurer TLS vers le serveur
PostgreSQL selon les paramètres de l’hébergeur.

Remettre au testeur, en privé, son URL, son nom d’utilisateur et le code
d’activation affiché une seule fois par la commande. Il ouvre « Mot de passe
oublié » sur son instance, entre le code, choisit son mot de passe et conserve
le nouveau code de récupération. Le code initial est alors invalidé.

Pour le service, configurer `FINTRACK_BETA_ID`, `FINTRACK_BETA_ORIGIN` et
`FINTRACK_DATABASE_URL`.
L’URL d’administration reste sur la machine d’administration. Le proxy HTTPS doit
transmettre l’hôte public et le protocole de la requête. Uvicorn doit accepter
les en-têtes du proxy de confiance. Le profil bêta refuse le HTTP, les hôtes
différents et les écritures sans l’origine HTTPS de l’instance. Les cookies
`__Host-fintrack_session` sont limités à cet hôte. Sans profil bêta,
les réglages de développement locaux continuent de s’appliquer.

Les tests d’isolation créent deux bases et rôles jetables. Pour les exécuter,
`FINTRACK_TEST_DATABASE_URL` doit viser un serveur de test dédié avec les
droits `CREATEDB` et `CREATEROLE`.

## Sauvegarder et restaurer PostgreSQL

Les sauvegardes PostgreSQL se font depuis une machine d’administration, avec
le rôle dédié du testeur, un accès direct à PostgreSQL et les outils
`pg_dump`, `pg_restore`, `psql` et `gpg`. Utiliser des outils PostgreSQL
de même version majeure que le serveur source et vérifier leur compatibilité
avec le serveur de reprise. Si les outils sont hors du PATH, renseigner
`FINTRACK_PG_DUMP`, `FINTRACK_PG_RESTORE`, `FINTRACK_PSQL` et `FINTRACK_GPG`.

Une sauvegarde contient le schéma, les opérations, les budgets, l’historique
et les accès du testeur. Les sessions sont exclues du dump. L’archive OpenPGP
est chiffrée et porte l’identifiant du testeur. Utiliser une phrase secrète
aléatoire propre à chaque testeur et la conserver séparément des archives.
Utiliser un volume temporaire chiffré pour la machine de recette, car les
fichiers intermédiaires sont traités en clair puis retirés. La destination
doit se trouver sur un système de fichiers qui accepte les liens physiques.
La commande ne remplace aucune archive existante.

### Créer une archive

Renseigner les trois variables de l’instance source, puis lancer la commande
en indiquant un fichier par sauvegarde. La phrase secrète est lue sans écho.
Un lancement planifié peut utiliser `--phrase-fichier` avec un secret monté
par le gestionnaire de secrets. Copier ensuite le fichier chiffré hors de
l’hébergement de l’application.

```powershell
.\.venv\Scripts\python.exe -m scripts.sauvegarder_postgres sauvegarder D:\Sauvegardes\alice-2026-12-30.gpg
```

### Restaurer et valider avant basculement

1. Sur un autre serveur ou projet PostgreSQL, provisionner une base vide et
   son rôle avec la commande `scripts.provisionner_testeur base` et le même
   `FINTRACK_BETA_ID`. Ne pas démarrer l’application ni provisionner un accès
   dans cette base avant l’import. Préserver la base source.
2. Pointer `FINTRACK_DATABASE_URL` vers cette cible et restaurer l’archive.
   La commande vérifie le testeur et la version du schéma. Les contrôles
   et l’import sont exécutés dans une seule transaction. Une base déjà
   initialisée est refusée.

```powershell
.\.venv\Scripts\python.exe -m scripts.sauvegarder_postgres restaurer D:\Sauvegardes\alice-2026-12-30.gpg
```

3. Démarrer une instance de recette sur la base restaurée. Reconnecter le
   testeur, contrôler les soldes, le dernier budget et l’historique avant
   d’affecter l’adresse de la bêta à la cible. Pour un basculement planifié,
   suspendre les écritures à la source avant la dernière sauvegarde.

Le [guide de déploiement de la bêta](DEPLOIEMENT-BETA.md) décrit la configuration
Render et Neon, l’activation des sauvegardes quotidiennes hors serveur web et
la recette de restauration hébergée.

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
