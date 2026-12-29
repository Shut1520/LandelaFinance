# Catégories — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /categories
**Source :** [Web/code/frontend/src/pages/categories/PageCategories.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/categories/PageCategories.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Organiser les catégories de revenu et de dépense, avec traçabilité des modifications. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête 12 col; onglets Dépenses/Revenus; formulaire nouvelle catégorie 4 col; liste Nom/Origine/État/Actions 8 col et filtres d'état; si besoin formulaire au-dessus. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : création et registre 8 col; mobile : sélecteur de sens, création repliable, filtres et liste avec nom, origine, état et actions. |
| Action dominante | Créer une catégorie |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Sens Dépenses/Revenus clairement marqué par état actif, ne pas utiliser orange pour coder l'intégralité des dépenses; formulaire Nom max 100 et erreur spécifique.
2. Les filtres Actives, Désactivées et Toutes s’appliquent au sens choisi. Le registre indique l’origine « Par défaut » ou « Personnalisée » et l’état. Seules les catégories personnalisées proposent un renommage, une désactivation ou une réactivation.
3. Le dialogue de renommage indique le nom actuel et demande un nom différent. La désactivation demande confirmation. Elle retire la catégorie des prochaines saisies tout en conservant les références des opérations existantes. La réactivation est une action distincte.
4. Le registre s’actualise après chaque action en gardant le sens et le filtre. Si la ligne qui portait le focus quitte la vue, le focus revient au filtre actif. Les refus conservent la saisie et le registre vide est annoncé.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester noms similaires, erreurs de création, catégories système et inactives.
- [ ] La désactivation conserve les références de catégorie des transactions antérieures.
- [ ] Dialogues de renommage/désactivation indiquent la cible.
- [ ] Tester changement d'onglet et clavier.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.

## 7. Recette de la phase 5.12

- Dix-sept stories couvrent les trois formats, la création repliable, les filtres au clavier, les catégories par défaut et personnalisées, les confirmations et les refus. Le double nom du repère « Catégories » détecté lors du premier audit a été corrigé.
- Chromium a vérifié la présence d’une liste sous 768 px et d’un tableau à partir de 768 px, de 320 à 1440 px dans les deux thèmes. Le formulaire et le registre se placent côte à côte à partir de 1100 px. Replier le formulaire conserve la saisie.
- Les tests de l’application vérifient les filtres envoyés à l’API, la création, le renommage, la désactivation et le retour du focus lorsque la catégorie disparaît de la liste mobile. Le lecteur d’écran et le zoom à 200 % restent à vérifier manuellement.
