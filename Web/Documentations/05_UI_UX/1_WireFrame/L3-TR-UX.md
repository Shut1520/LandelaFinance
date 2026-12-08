# L3-TR-UX — Wireframes de la saisie avancée

Lot 3 — UC-017 à UC-021. Ce document prépare les quatre écrans du paquet UX avant leur dessin et leur validation dans Figma. Les parcours suivent le contrat `openapi.yaml`, les critères d’acceptation et les règles métier ; les écarts de contrat encore ouverts sont signalés au lieu d’être masqués par l’interface.

## Direction et canevas

- Reprendre les fondations FinTrack : papier, encre bleue pour les actions, graphite pour les montants et textes, rouge pour les refus/annulations, surligneur pour l’état actif ; Literata pour les titres et montants, Schibsted Grotesk pour le texte.
- Prévoir un canevas ordinateur de 1280 px et un canevas téléphone de 390 px pour chaque écran, en réutilisant la navigation et les composants déjà présents.
- Le montant, sa devise et le compte concerné restent visuellement associés. Les conversions éventuelles montrent les devises source et cible ainsi que le taux utilisé ; aucun taux manquant ne se traduit par un montant converti à zéro.
- Chaque écran prévoit les états chargement, erreur avec possibilité de réessayer, vide, envoi en cours et succès. Les erreurs qui bloquent une action restent visibles près du formulaire et dans un message annoncé aux technologies d’assistance.
- Navigation clavier, focus visible, libellés explicites, ordre de lecture cohérent et contrastes conformes aux décisions d’accessibilité du projet.

## 1. Paiements partiels d’une dépense — UC-017

**Entrées API :** OPE-05 et OPE-06 (`/depenses/{id}/paiements`).

**Structure**

1. Fil d’Ariane vers le détail de la dépense.
2. En-tête « Paiements de la dépense » avec libellé, date, catégorie et compte de la dépense d’origine.
3. Résumé : montant total de la dépense, montant déjà réglé et restant à payer, en devise de la dépense.
4. Registre chronologique des paiements : date, montant et devise, conversion le cas échéant, sources/allocation lorsque les données sont disponibles.
5. Formulaire « Ajouter un paiement » : montant, date de paiement et répartition facultative entre sources de financement. L’action principale reste désactivée si le montant est absent ou dépasse le restant connu.
6. Après enregistrement, actualiser le registre et le restant ; empêcher une double soumission et conserver une erreur explicite en cas de refus faute de fonds.

**Adaptation mobile :** le résumé devient un bloc compact avant le formulaire ; chaque paiement est une ligne empilée avec date puis montant/devise. Les champs et actions occupent la largeur disponible.

**Point à résoudre avant validation Figma :** EF-TR-026 et le critère de recette prévoient plusieurs paiements en devises différentes, avec conversion et restant contrôlé en devise de référence. Le corps OPE-05 ne définit actuellement ni devise/taux du paiement ni structure de `sources` (objets génériques) ; la sortie `Paiement` n’expose qu’un montant. Ne pas figer le formulaire multi-devise avant alignement du contrat.

## 2. Remboursement d’une dépense — UC-018

**Entrée API :** OPE-07 (`/depenses/{id}/remboursements`).

**Structure**

1. Contexte immuable de la dépense d’origine : description, date, montant brut et catégorie.
2. Résumé des remboursements déjà enregistrés et de la dépense nette, en distinguant montant brut, remboursement cumulé et net.
3. Formulaire de remboursement reçu : compte de destination, montant, devise, date et description facultative.
4. Aide contextuelle rappelant qu’un remboursement est lié à la dépense, réduit la dépense nette et n’est pas un revenu.
5. Si le montant excède le restant remboursable, montrer l’excédent et demander de corriger ou de le qualifier ; ne jamais le classer automatiquement comme revenu.
6. Confirmation de réussite puis actualisation du détail. L’envoi utilise une clé d’idempotence et affiche les erreurs de fonds, de compte ou de montant sans effacer la saisie.

**Adaptation mobile :** formulaire en une colonne ; résumé brut/cumulé/net en lignes distinctes ; le compte et sa devise restent visibles avant confirmation.

**Point à résoudre avant validation Figma :** OPE-07 accepte une devise de remboursement qui peut différer de celle de la dépense, mais le contrat ne décrit pas le calcul du restant remboursable converti ni le schéma de réponse de l’excédent. Prévoir visuellement les devises distinctes, sans inventer la conversion ou le parcours de qualification.

## 3. Opérations « À qualifier » — UC-019 et UC-020

**Entrées API :** OPE-08 (création), OPE-09 (liste), OPE-10 (qualification).

**Écran / parcours**

1. Dans « Nouvelle opération », ajouter un type « À qualifier » distinct de dépense, revenu et transfert.
2. Formulaire provisoire : compte, sens (entrée/sortie), montant, devise, date, description et note. La catégorie et la nature ne sont pas demandées à la saisie provisoire.
3. Après création, afficher un état « À qualifier » et préciser que le mouvement modifie immédiatement le solde mais reste exclu des revenus, dépenses, budgets et analyses tant qu’il n’est pas qualifié.
4. Vue de traitement : liste paginée des opérations en attente, avec date, compte, sens, description, montant/devise et action « Qualifier ».
5. Parcours de qualification : reprendre le mouvement existant, présenter la nature et les champs complémentaires nécessaires, demander confirmation, puis retirer l’élément de la liste et actualiser les indicateurs. Le solde ne doit pas bouger une seconde fois.
6. Prévoir un état vide et un rappel visuel discret du nombre d’éléments en attente ; aucune opération non résolue ne doit être transformée automatiquement.

**Adaptation mobile :** file sous forme de cartes compactes ; les détails s’ouvrent sur une vue dédiée ; l’action de qualification demeure explicite et accessible.

**Écart bloquant entre spécifications :** UC-020 et les critères CA-AQ-02/03 autorisent aussi transfert, remboursement, dette ou créance, avec champs associés. OPE-10 ne permet actuellement que `REVENU` ou `DEPENSE` et requiert catégorie/nature. La maquette doit rester limitée aux deux choix réellement exposés par le contrat tant que celui-ci n’est pas aligné avec les cas d’utilisation et règles métier. Les autres natures sont à annoter comme non couvertes, pas à présenter comme fonctionnelles.

## 4. Doublons potentiels — UC-021

**Entrées API :** OPE-11 (liste), OPE-12 (décision).

**Structure**

1. Liste des paires en attente, chacune présentée comme une comparaison de deux opérations : date, type, compte, montant/devise, description et éléments disponibles.
2. Indication « doublon potentiel » et accès aux détails des deux côtés ; ne pas présenter la détection comme une certitude.
3. Deux actions distinctes : « C’est légitime » et « Fusionner ». Aucune action automatique ni fusion implicite à la création.
4. Avant fusion, confirmation expliquant que l’opération d’origine est conservée et que la nouvelle sera annulée avec une trace « doublon de » ; le montant de l’originale ne change pas.
5. Laisser sélectionner les informations complémentaires de la nouvelle opération à reporter sur l’originale (note, catégorie, nature, description), puis afficher un récapitulatif avant confirmation.
6. Après décision, retirer la paire de la file et rafraîchir l’historique ; conserver la paire confirmée comme légitime hors de la file.

**Adaptation mobile :** comparaison en deux cartes empilées avec intitulés « Opération conservée » et « Opération comparée », puis décisions dans une zone séparée ; confirmer la fusion dans une boîte accessible.

**Écart bloquant entre spécifications :** EF-TR-038 et CA-AQ-07 demandent le report de champs complémentaires sur l’originale. Le corps OPE-12 n’accepte que les identifiants des deux opérations et la décision. Le parcours de fusion avec choix des champs nécessite une évolution du contrat avant d’être présenté comme réalisable.

## État du paquet

- Spécification locale des quatre écrans rédigée à partir des sources projet.
- Non terminé : wireframes et maquettes ordinateur/téléphone dans Figma, puis validation visuelle.
- Figma n’a pas été modifié dans cette session : l’outil de conception n’a pas pu négocier sa capacité de skill. Les trois écarts de contrat ci-dessus doivent aussi être arbitrés avant la validation des parcours concernés.
