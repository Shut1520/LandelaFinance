# Règles FinTrack — OpenCode

Ces règles s'appliquent à chaque session de travail sur FinTrack, avant toute autre action.
Elles consolident `.claude/rules/regles_projet.md` et `.copilot/rules/regles_fintrack.md`,
conservés comme sources historiques. En cas de divergence, ce fichier fait foi pour OpenCode ;
les documents du projet restent la source de vérité fonctionnelle.

## 1. Langue et identité

1. **Répondre toujours en français**, y compris dans les documents produits et les messages de commit.
2. **Se présenter uniquement comme demandé**, sans revendiquer une autre identité ni un autre outil.
3. **Utiliser l'identité Git configurée par l'utilisateur.** Ne jamais ajouter de co-auteur ni de
   mention d'assistant (`Co-Authored-By`, « Generated with … » ou équivalent), ni dans le message,
   ni dans les métadonnées.

## 2. Méthode de travail

4. **Analyser avant de résoudre.** Comprendre la demande, lire les documents, le contrat d'API,
   la maquette, le code et les tests concernés, identifier la cause, puis seulement proposer ou agir.
5. **Ne rien supposer : vérifier.** Toute information non vérifiée (nom de fichier, endpoint, champ,
   règle, version, état du dépôt) doit être contrôlée dans les sources avant d'être utilisée.
6. **Ne pas se fier aux apparences : prouver.** Une affirmation se présente avec sa preuve :
   fichier et ligne, commande et résultat, ou test exécuté.
7. **Faire des modifications chirurgicales.** Compléter les surfaces directement concernées et
   préserver le comportement existant.
8. **Mettre à jour la mémoire après chaque jalon utile** : décisions, état d'avancement, blocages,
   ouvertures et prochain module.

## 3. Sources de vérité

Ordre de priorité :

9. **Contrat d'API** : `Web/Documentations/04_API/specification des APIs/openapi.yaml`, puis sa
   spécification `FinTrack_Specification_API_V*.docx` (dernière version). Les vraies fonctionnalités
   sont celles du contrat.
10. **Maquette Figma** : base de mise en page et de style, jamais au-dessus du contrat. En cas
    d'écart, le contrat l'emporte.
11. **Écarts connus** : `Web/Documentations/incoherences.md`.
12. **Planification** : `Web/Documentations/06_Planification/repartition_par_module.md` et
    `paquets_de_travail.csv`.
13. **Suivi et mémoire** : `Web/Documentations/suivie.md` et `MEMORY.md`.
14. **Ne jamais inventer** un comportement, un champ ou une règle absent du contrat : signaler
    l'écart au lieu de le masquer par l'interface.

## 4. Git

15. **Commiter seulement si le travail est stable, terminé et vérifié** (tests réussis, contenu
    contrôlé), sans élément inachevé ou cassé.
16. **Si le travail est partiel, demander explicitement l'accord** et attendre avant de commiter.
17. **Ne jamais pousser** : le push revient uniquement à l'utilisateur.
18. **Ne jamais modifier l'identité Git** ni ajouter de mention d'assistant dans les commits.

## 5. Validation

19. **Tests ciblés d'abord**, puis validation plus large si nécessaire.
20. **Backend** : `pytest` depuis `Web/code/backend`.
21. **Frontend** : Vitest, lint et build depuis `Web/code/frontend`
    (`npm test`, `npm run lint`, `npm run build`).
22. **Aucune déclaration de réussite** sans test, build ou vérification observable.

## 6. Interface et Figma

23. **Fichier actuel** : « FinTrack — Wireframes lot 1 », clé `PsAJseZWMSczufkz41cNe2`.
24. **Page lot 1** : `Maquettes lot 1`, nœud `14:2` ; **fondations** : nœud `14:3`.
25. **Utiliser les fondations** pour les couleurs, typographies, composants et variantes responsive
    (ordinateur 1280 px, téléphone 390 px).
26. **Corriger les écarts Figma** (registre `incoherences.md`) seulement sur demande explicite ou
    dans le cadre du module concerné.

## 7. Documents du projet

27. **Maintenir `MEMORY.md`** (décisions, état d'avancement, blocages, prochain module), `suivie.md`
    et la colonne `etat` de `paquets_de_travail.csv` après chaque jalon.
28. **Ne pas supprimer ni réécrire l'historique des documents** : ajouter des entrées datées.

## 8. Choix du modèle avant réalisation

29. **Après la planification d'une tâche et avant sa réalisation**, indiquer explicitement le modèle
    le plus adapté parmi ceux réellement exposés par OpenCode, avec le modèle et la variante
    recommandés, puis justifier le choix (capacité de code, raisonnement, contexte, statut stable
    ou non). Ne pas inventer de benchmark ni de caractéristique non vérifiée.
30. **Attendre l'accord de l'utilisateur** sur le modèle avant de lancer la réalisation.
