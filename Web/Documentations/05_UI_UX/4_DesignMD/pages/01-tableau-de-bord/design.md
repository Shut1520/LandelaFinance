# Tableau de bord — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /
**Source historique :** [Web/code/frontend/src/pages/tableau/PageTableauDeBord.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/tableau/PageTableauDeBord.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

[Page en cours de refonte](../../../../../code/frontend/src/pages/tableau/PageTableauDeBord.jsx)

## 1. Intention et limite fonctionnelle

Comprendre la situation actuelle et l'activité sur la période sans confondre patrimoine, disponible et épargne. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | Le bandeau global porte « Nouvelle opération ». Dans la page, le titre précède le choix de période. Rangée 4 indicateurs × 3 col; patrimoine 5 col, soldes actuels 7 col; répartition 5 col, évolution 7 col. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : 2 indicateurs × 4 col puis blocs 8 col. Mobile : 2 indicateurs × 2 col si valeurs lisibles, sinon 4 col; patrimoine, disponible/épargne, répartition, évolution en pile. |
| Action dominante | « Nouvelle opération » dans le bandeau ou « Saisir » dans la barre mobile ouvre /operations/nouvelle. |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Période : conserver ChoixPeriode, deux dates renseignées et fin égale ou postérieure au début avant requête; distinguer explicitement les valeurs de période (revenus, dépenses nettes, solde, épargne nette) des soldes actuels.
2. Patrimoine : une ligne par devise renvoyée. Afficher le total converti fourni par le serveur avec sa devise de référence. Si une conversion manque alors que le patrimoine contient des montants, afficher « Taux manquant » et un lien vers Taux de change.
3. Fonds disponibles et épargne actuelle : titres distincts, pas d'addition trompeuse; afficher les montants de chaque devise. Ne pas présenter l'épargne comme du disponible.
4. Dépenses par catégorie : liste triée selon données, montants et part lorsque le serveur renvoie un pourcentage. Pour l’évolution, afficher les revenus et les dépenses par mois avec les libellés de chaque valeur.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Une période invalide ne produit pas de fausses valeurs; la synthèse, la répartition et l’évolution présentent leur chargement et leurs erreurs séparément.
- [ ] Vérifier un compte USD + CDF sans taux, puis avec taux; aucune somme nominale entre devises.
- [ ] Vérifier période vide, montant négatif, zéro réel, et longue devise/valeur.
- [ ] Nouvelle opération accessible au clavier et navigation mobile Saisir.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.

## 7. Recette de la phase 5.1

Les [aperçus Storybook](../../../../../code/frontend/src/pages/tableau/TableauDeBord.stories.jsx) présentent les formats ordinateur, tablette et téléphone, le chargement, le taux manquant, la période vide avec zéro réel, l’erreur partielle et la période personnalisée. Ils utilisent des données fictives sans requête réseau.

Le contrôle Chromium de la compilation Storybook couvre quatre cas à huit largeurs de 320 à 1 440 px dans les deux thèmes. Le test comprend un montant négatif long. Il vérifie l’absence de débordement horizontal et les changements de disposition de la grille. L’activation au clavier de « Nouvelle opération » transfère le focus au titre de la saisie.

Les essais manuels au lecteur d’écran et à 200 % de zoom restent à effectuer.
