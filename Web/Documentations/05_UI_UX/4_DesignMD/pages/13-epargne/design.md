# Épargne — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /epargne
**Source :** [Web/code/frontend/src/pages/epargne/PageEpargne.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/epargne/PageEpargne.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Protéger les fonds de secours tout en suivant des objectifs flexibles et des comptes d’épargne réels. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête 12 col; trois indicateurs 4 col (disponible, épargne totale, épargne libre); nouvel objectif 5 col, liste objectifs 7 col avec filtre; cartes de progression en registre. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : indicateurs 4+4 puis 8; formulaire 8 col au-dessus des objectifs; mobile : montants par devise en pile, création repliable, actions par objectif explicites. |
| Action dominante | Créer un objectif; Contribuer/Retirer selon intention |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Séparer disponible, épargne totale et épargne libre; USD/CDF séparés. Pas d'épargne virtuelle. Si aucun compte d'épargne : lien Créer un compte d'épargne; ne pas rendre l'objectif possible sans compte réel.
2. La création rattache l’objectif à un compte d’épargne actif et à une devise qu’il détient. Chaque fiche indique le montant épargné, la cible, la progression renvoyée par le serveur, le statut et les dates disponibles. Le filtre distingue tous les objectifs, les objectifs en cours, atteints et abandonnés.
3. La contribution transfère un montant d’un compte de fonds disponibles vers le compte d’épargne. Le retrait revient vers un compte disponible qui détient la devise de l’objectif. Les deux opérations restent des transferts.
4. Le service autorise la modification et l’abandon seulement pour un objectif en cours. L’abandon demande confirmation et accepte un motif facultatif. Les fonds restent sur le compte d’épargne et peuvent être retirés. L’historique de chaque objectif conserve les contributions et retraits, y compris les opérations annulées.
5. Barre de progression peut atteindre/dépasser cible; conserver valeur textuelle exacte, barre saturée à 100% avec libellé 'objectif dépassé' si applicable.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester un objectif atteint ou dépassé, une hausse de cible pendant qu’un objectif est en cours, un retrait et un abandon avec fonds conservés.
- [ ] Tester aucun compte d'épargne, objectif CDF, montants USD/CDF non agrégés sans conversion.
- [ ] Une contribution n'augmente pas le disponible; retrait ne double pas les revenus.
- [ ] Contrôler historique et erreurs sans épargne négative inventée.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.

## 7. Recette de la phase 5.13

- Dix-sept stories couvrent les formats, la création en CDF, le compte d’épargne manquant, les cartes filtrées par statut, les transferts, leurs refus, l’abandon, l’historique et la pagination.
- Chromium a vérifié le rendu de 320 à 1440 px aux largeurs 320, 390, 667, 768, 1024 et 1440 px dans les deux thèmes. Les indicateurs passent sur deux colonnes à 768 px, puis sur trois à 1100 px avec le formulaire et les objectifs côte à côte.
- Les tests d’intégration couvrent la contribution, la sélection d’un compte trouvé sur une page suivante et l’affichage de la progression exacte d’un objectif dépassé. Le lecteur d’écran et le zoom à 200 % restent à vérifier manuellement.
