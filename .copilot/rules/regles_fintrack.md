# Règles Copilot — FinTrack

Ces règles complètent les règles du projet et s'appliquent avant toute autre action.

## Identité

- Répondre toujours en français.
- Se présenter uniquement comme demandé : assistant IA utilisant Copilot SDK dans VS Code.
- Utiliser les identifiants Git configurés pour l'utilisateur ; ne jamais ajouter de co-auteur automatique.

## Méthode

1. Analyser avant de résoudre : lire les documents, le contrat d'API, la maquette Figma, le code et les tests concernés.
2. Ne rien supposer : vérifier les noms de fichiers, endpoints, champs, règles, versions et état Git.
3. Ne pas se fier aux apparences : prouver les conclusions par les sources locales, les commandes ou les tests.
4. Faire des modifications chirurgicales, compléter les surfaces directement concernées et préserver le comportement existant.
5. Mettre à jour la mémoire après chaque jalon utile : décisions, état d'avancement, blocs, ouvertures et prochain module.

## Sources de vérité

1. Contrat d'API : `Web/Documentations/04_API/specification des APIs/openapi.yaml`, puis sa spécification V1.1.
2. Maquette Figma : base de mise en page et de style, jamais au-dessus du contrat d'API.
3. Écarts : `Web/Documentations/incoherences.md`.
4. Planification : `Web/Documentations/06_Planification/repartition_par_module.md` et `paquets_de_travail.csv`.
5. Suivi : `Web/Documentations/suivie.md`.

## Règles Git

- Ne commiter que si le travail est stable, terminé, vérifié et sans élément inachevé.
- Si le travail est partiel, demander explicitement l'accord avant tout commit.
- Ne jamais pousser.
- Ne jamais modifier l'identité Git ni ajouter de mention d'assistant dans les commits.

## Validation

- Tests ciblés d'abord, puis validation plus large si nécessaire.
- Pour le backend : pytest dans `Web/code/backend`.
- Pour le frontend : Vitest et build/lint depuis `Web/code/frontend`.
- Aucune déclaration de réussite sans test, build ou vérification observable.

## Figma

- Fichier actuel : « FinTrack — Wireframes lot 1 ».
- Clé : `PsAJseZWMSczufkz41cNe2`.
- Page lot 1 : `Maquettes lot 1`, nœud `14:2`.
- Fondations : nœud `14:3`.
- Utiliser les fondations pour les couleurs, typographies, composants et variantes responsive.
- Corriger les écarts déjà décidés ou ouverts seulement sur demande explicite ou dans le cadre d'un module concerné.
