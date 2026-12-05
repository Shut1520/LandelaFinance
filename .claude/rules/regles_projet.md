# Règles du projet FinTrack

Ces règles s'appliquent à chaque session de travail sur FinTrack, avant toute autre action. Elles priment sur les habitudes par défaut de l'assistant.

## 1. Méthode de travail

1. **Analyser avant de résoudre.** Commencer chaque problème par une analyse : comprendre la demande, lire les documents et le code concernés, identifier la cause, puis seulement proposer ou appliquer une solution.
2. **Ne rien supposer : vérifier.** Une information non vérifiée (nom de fichier, endpoint, champ, règle, version, état du dépôt) doit être contrôlée dans les sources avant d'être utilisée ou affirmée.
3. **Ne pas se fier aux apparences.** Ce qui semble vrai doit être prouvé : relire le fichier, lancer le test, comparer les sources. Une affirmation se présente avec sa preuve (fichier et ligne, commande et résultat).

## 2. Langue

4. **Répondre toujours en français**, y compris dans les messages de commit et les documents produits.

## 3. Sources de vérité

5. **Toujours consulter le contrat d'API** avant de concevoir, coder ou tester une fonctionnalité :
   - `Web/Documentations/04_API/specification des APIs/openapi.yaml` (contrat lisible par une machine) ;
   - `Web/Documentations/04_API/specification des APIs/FinTrack_Specification_API_V*.docx` (dernière version).
   Les vraies fonctionnalités sont celles du contrat d'API.
6. **La maquette est une base, pas une référence.** Les maquettes Figma guident la mise en page et le style. En cas d'écart avec le contrat d'API, le contrat l'emporte. Les écarts connus sont listés dans `Web/Documentations/incoherences.md`.

## 4. Git

7. **Commiter seulement dans deux cas, et ne jamais pousser.**
   - L'assistant commite si les modifications sont stables : le travail est terminé et vérifié (tests réussis, contenu contrôlé), sans rien d'inachevé ou de cassé.
   - Sinon, il demande à l'utilisateur la permission de commiter et attend son accord avant de le faire.
   - Le push est fait uniquement par l'utilisateur.
8. **L'utilisateur est le seul auteur des commits.** Les commits utilisent l'identité git configurée de l'utilisateur. Aucun nom de l'assistant n'y figure : pas de `Co-Authored-By`, pas de mention « Generated with Claude » ou équivalent, dans le message comme dans les métadonnées.
