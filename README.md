# LandelaFinance

LandelaFinance est une application locale de gestion des finances personnelles. Elle permet de suivre ses comptes dans plusieurs devises, de saisir ses opérations et de comparer ses dépenses à ses budgets. Elle couvre aussi l’épargne, les dettes, les créances et les prévisions.

Le nom **FinTrack** reste utilisé dans le contrat d’API, certains chemins et les variables de configuration.

## Démarrer en local

Les commandes suivantes utilisent PowerShell sous Windows. Prévoir Python 3.12 avec le lanceur `py`, Node.js 24 et npm. Ouvrir deux terminaux à la racine du dépôt.

### 1. Lancer l’API FastAPI

```powershell
Set-Location Web/code/backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Au premier démarrage, le backend crée la base SQLite dans `Web/code/backend/data/`. Pour choisir un autre emplacement, définir `FINTRACK_DATA_DIR` avant de lancer Uvicorn. La [documentation interactive de l’API](http://127.0.0.1:8000/docs) permet de vérifier que le serveur répond.

### 2. Lancer l’interface React

Dans le second terminal, exécuter les commandes suivantes.

```powershell
Set-Location Web/code/frontend
npm ci
npm run dev
```

Ouvrir [LandelaFinance](http://127.0.0.1:5173). Vite relaie les requêtes `/api` vers le port 8000. Au premier accès, conserver le code de récupération en lieu sûr. Il ne sera affiché qu’une fois.

Pour les démarrages suivants, relancer uniquement Uvicorn et `npm run dev` depuis leurs dossiers respectifs.

## Vérifier le projet

| Dossier | Commande | Vérification |
| --- | --- | --- |
| `Web/code/backend` | `.\.venv\Scripts\python.exe -m pytest --cov=app` | Tests Python et couverture |
| `Web/code/frontend` | `npm test` | Suite de tests frontend |
| `Web/code/frontend` | `npm run lint` | Analyse statique avec Oxlint |
| `Web/code/frontend` | `npm run build` | Compilation de production dans `dist/` |

### Storybook et refonte graphique

Sur la branche `design/landela-ui`, depuis `Web/code/frontend`, installer Chromium avec `npx playwright install chromium` avant le premier lancement des tests navigateur.

- `npm run storybook` ouvre le catalogue des composants sur le port 6006.
- `npx storybook tools test run` exécute les stories et les contrôles d’accessibilité.
- `npx storybook tools test run --changed` limite la vérification aux stories touchées par les modifications locales.

## Repères dans le dépôt

- [Contrat OpenAPI](Web/Documentations/04_API/specification%20des%20APIs/openapi.yaml) — référence fonctionnelle de l’API locale.
- [Backend](Web/code/backend/README.md) — organisation des services, de la base et des tests.
- [Interface React](Web/code/frontend/src/) — pages, services et composants.
- [Charte graphique](Web/Documentations/05_UI_UX/3_CharteGraphique/LandelaFinance_Charte_Graphique_V1.0.docx) et [spécifications par page](Web/Documentations/05_UI_UX/4_DesignMD/LandelaFinance_Specifications_Design_Par_Page_V1.0.zip) — références de la refonte.
- [Planification](Web/Documentations/06_Planification/README.md) — découpage du travail par module.

## Données personnelles

Garder les bases, sauvegardes, journaux et exports financiers hors du dépôt. Pour reproduire un problème, utiliser des données fictives. Git ne sauvegarde pas le contenu du dossier local `data/`.
