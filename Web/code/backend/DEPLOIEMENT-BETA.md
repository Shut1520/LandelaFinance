# Déploiement de la bêta LandelaFinance

La configuration prévoit un service Render et un projet Neon PostgreSQL 18 par testeur. Commencer avec un testeur fictif à Francfort, puis créer des services et projets distincts pour les testeurs invités. Le [Blueprint Render](../../../render.yaml) suit la branche `BD` et se déploie manuellement. Pour un autre testeur, créer un service Docker avec le même dépôt et choisir un nom Render unique.

## Provisionner Neon et démarrer Render

1. Créer le projet Neon à Francfort et noter sa chaîne de connexion **directe** d’administration. Réserver le compte administrateur au provisionnement sur un poste de confiance.
2. Choisir un identifiant pseudonyme court, par exemple `recette`, puis réserver le nom du service Render et relever son URL HTTPS exacte. Préparer un mot de passe aléatoire d’au moins 32 caractères pour le rôle dédié, encoder les caractères spéciaux dans l’URL et conserver le secret dans le gestionnaire de mots de passe.
3. Depuis `Web/code/backend`, injecter les variables suivantes dans le terminal de provisionnement.

   | Variable | Valeur |
   | --- | --- |
   | `FINTRACK_BETA_ID` | `recette` |
   | `FINTRACK_BETA_ORIGIN` | URL HTTPS du service, sans slash final |
   | `FINTRACK_BETA_ADMIN_URL` | URL directe d’administration Neon avec `sslmode=verify-full` |
   | `FINTRACK_DATABASE_URL` | URL directe de la base **et** du rôle `fintrack_beta_recette`, avec `sslmode=verify-full` |

   Sous Linux, ajouter `sslrootcert=system` à chacune des URL. Avec libpq sous Windows, fournir au besoin le chemin d’un fichier d’autorités publiques de confiance via `sslrootcert` (encoder le chemin dans l’URL).

   ```sh
   python -m scripts.provisionner_testeur base --neon
   python -m scripts.provisionner_testeur acces recette
   ```

   Remettre le code d’activation par canal privé. L’écran « Récupération de l’accès » permet de définir le premier mot de passe. Retirer ensuite l’URL d’administration de l’environnement du terminal.
4. Dans Render, renseigner l’identifiant, l’origine HTTPS et l’URL du rôle dédié. Le Blueprint gratuit utilise `FORWARDED_ALLOW_IPS=*` car le port d’écoute est derrière le proxy Render et l’offre gratuite ne reçoit pas de trafic du réseau privé. Si l’entrée réseau change, restreindre cette variable aux proxys de confiance. Le service doit reconnaître HTTPS derrière le proxy pour accepter l’origine et émettre le cookie sécurisé.
5. Déployer, puis vérifier avec le testeur fictif le chargement du frontend, l’activation, la connexion, la persistance après redémarrage et le refus d’une requête POST d’origine étrangère. Le port Render est fourni par `PORT`. La configuration utilise le contrôle de santé TCP.

Le quota gratuit Render de 750 heures par mois est partagé par les services du même espace. Vérifier la consommation avant d’inviter plusieurs testeurs. Voir la [configuration Render](https://render.com/docs/blueprint-spec), les [ports et la terminaison HTTPS](https://render.com/docs/web-services), les [limites de l’offre gratuite](https://render.com/docs/free) et la [connexion directe Neon](https://neon.com/docs/connect/connection-pooling).

## Activer les sauvegardes quotidiennes

Le [workflow GitHub Actions](../../../.github/workflows/sauvegardes-beta.yml) tourne à **02 h 17 UTC** et propose un lancement manuel. Il produit une archive AES-256 par instance sur un runner séparé et l’envoie dans un compartiment privé compatible S3. Les objets portent l’identifiant pseudonyme et l’heure UTC. Configurer une conservation de 90 jours et vérifier la capacité et les alertes du stockage avant l’ouverture de la bêta.

| Type | Nom | Valeur |
| --- | --- | --- |
| Variable | `FINTRACK_BACKUP_S3_URI` | `s3://<compartiment>/<prefixe>` |
| Variable | `FINTRACK_BACKUP_S3_ENDPOINT` | URL HTTPS du fournisseur S3 |
| Variable | `FINTRACK_BACKUP_S3_REGION` | Région exigée par le fournisseur |
| Secret | `FINTRACK_BACKUP_ACCESS_KEY_ID` | Identifiant S3 limité à l’écriture dans le préfixe |
| Secret | `FINTRACK_BACKUP_SECRET_ACCESS_KEY` | Clé secrète associée |
| Secret | `FINTRACK_BETA_BACKUPS` | Tableau JSON des paramètres par testeur |
| Variable | `FINTRACK_BACKUPS_ENABLED` | `true` quand le stockage et les secrets sont prêts |

```json
[
  {
    "id": "recette",
    "origin": "https://landelafinance-recette.onrender.com",
    "database_url": "postgresql+psycopg://fintrack_beta_recette:<secret-encode>@<hote-direct>/fintrack_beta_recette?sslmode=verify-full&sslrootcert=system",
    "phrase": "<phrase aleatoire d’au moins 24 caracteres>"
  }
]
```

Conserver les phrases de chiffrement dans un coffre séparé du compartiment. Prévoir un accès de lecture distinct pour la reprise. La clé du runner doit pouvoir écrire et terminer les téléversements multipart de son préfixe. Un échec sur une instance laisse les autres sauvegardes se poursuivre et rend l’exécution rouge.

GitHub déclenche le calendrier depuis la branche par défaut `main`. Après intégration du workflow et configuration des variables, lancer **Run workflow** sur `main` avec la seule instance fictive. Contrôler la présence de l’objet chiffré dans S3, puis télécharger cet objet avec le compte de reprise. [Règles de planification de GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

## Restaurer depuis le stockage

1. Créer un projet Neon de reprise séparé. Utiliser la même identité bêta et créer la base vide via `base --neon`. Garder Render déconnecté de cette cible jusqu’à la fin de la restauration.
2. Depuis un poste doté des clients PostgreSQL 18 et de GnuPG, viser la nouvelle base par son URL directe TLS, puis exécuter la restauration. Saisir la phrase à l’invite.

   ```sh
   python -m scripts.sauvegarder_postgres restaurer chemin/vers/archive.zip.gpg
   ```

3. Vérifier la connexion avec le mot de passe du testeur, la présence des comptes, soldes et budgets, ainsi que le rejet des anciens cookies de session. Pour la recette, vérifier aussi qu’une archive altérée ou destinée à un autre testeur est refusée. Basculer l’URL de Render seulement après validation de la cible. Conserver la source jusqu’à la fin de la vérification.
