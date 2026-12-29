# Opérations à qualifier — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /a-qualifier
**Source historique :** [Web/code/frontend/src/pages/aqualifier/PageAQualifier.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/aqualifier/PageAQualifier.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

[Page en cours de refonte](../../../../../code/frontend/src/pages/aqualifier/PageAQualifier.jsx)

## 1. Intention et limite fonctionnelle

Résoudre les opérations de nature inconnue en gardant leur mouvement de compte déjà réalisé. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête et explication courte 12 col; liste 12 col (date, description, sens, compte/devise, montant, Qualifier et Détail); dialogue jusqu’à 640 px avec formulaire conditionnel. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : listes 8 col; mobile : montant et sens visibles, Détail secondaire, Qualifier principal; modal scindée en groupes verticaux. |
| Action dominante | Qualifier une ligne |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Afficher exclusivement les éléments en attente du service; recherche/filtre supplémentaires non supposés. Bouton « Afficher plus » si pagination; Détail vers transaction.
2. Le dialogue propose Revenu et Remboursement de dépense pour une entrée, Dépense pour une sortie, et Transfert, Remboursement d’engagement et Engagement initial pour les deux sens. Un remboursement d’engagement lie une entrée à une créance et une sortie à une dette. Les champs varient selon le type. Le taux apparaît uniquement quand les devises diffèrent.
3. Faire apparaître un avertissement court : entrée/sortie déjà comptabilisée sur ce compte, la qualification complète l’identité du mouvement d’origine sans le rejouer. Pour un transfert, le serveur crée le mouvement sur le compte de contrepartie.
4. Garder le montant et la devise d'origine en rappel; afficher les choix d'entités et erreurs de chargement, laisser la contrepartie et la devise à choisir parmi celles du compte sélectionné. Sans taux saisi, le serveur utilise le taux courant. Après succès sortir la ligne de l'attente et actualiser les agrégats.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester chaque nature, contrepartie en devise différente, liste de tiers vide, rejet en cas de champs manquants.
- [ ] Ne pas soumettre en double; le statut en attente reste si erreur.
- [ ] Focus sur titre du dialogue, retour au bouton ou à la ligne suivante après validation.
- [ ] État vide explicite « Aucune opération en attente de qualification ».

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.

## 7. Recette de la phase 5.5

Les [aperçus Storybook](../../../../../code/frontend/src/pages/aqualifier/AQualifier.stories.jsx) présentent les trois formats, les états de la liste, les choix liés au sens du mouvement et un refus de qualification. Les tests applicatifs vérifient le curseur, le maintien de la saisie après refus et le retrait de la ligne après confirmation du serveur. Le focus va vers la prochaine ligne disponible ou le titre.

Le contrôle Chromium sur le build de production vérifie le registre et le dialogue interdevise à six largeurs de 320 à 1 440 px, en clair et sombre, avec une description longue. Le focus revient à « Qualifier » lorsque le dialogue se ferme sans enregistrement. Les essais manuels au lecteur d’écran et à 200 % de zoom restent à faire.
