# LandelaFinance — Contrat de design transversal V1.0

**Statut :** fondations artistiques validées, prescriptions d'implémentation proposées à validation.
**Date :** 19 décembre 2026 · **Référence Figma :** [Design System V1.0](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).
**Code de référence :** [frontend au SHA 71b2e124e933](https://github.com/Shut1520/LandelaFinance/tree/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src).

## 1. Priorité des sources

1. Règles métier et exigences fonctionnelles existantes (le redesign ne les modifie pas).
2. Fondations artistiques validées et variables/styles Figma.
3. Le présent contrat UI et les fichiers par vue sont des prescriptions de réalisation, pas des maquettes finales ni de nouvelles exigences métier.
4. En cas d'écart code/métier, consigner l'écart et demander validation ; ne pas inventer calcul ni fonctionnalité.

## 2. Direction artistique

Modern Ledger, Contemporary Premium : 70 % espace de travail financier, 30 % touche éditoriale. Priorité à la lecture des chiffres, recherche et saisie; composition structurée, contrastes francs, densité maîtrisée. Une seule action dominante par zone. Pas de glow, gradient décoratif, glassmorphism, badges gratuits, gros arrondis, illustration générique, emojis, icônes multicolores ou cartes sans fonction. Une interface sobre peut être riche en données. Utiliser la couleur de statut pour un sens ou un état, pas pour remplir l'écran.

## 3. Couleurs, tokens CSS et thème

Ne jamais coder les couleurs en dur dans un écran. Les noms CSS reprennent les rôles Figma (slash/dot → tiret). Migrer les anciennes variables papier/encre/surligneur vers les nouveaux rôles. Les **16 rôles** par thème incluent text.on-navigation, ajouté pour la lisibilité de la navigation. Le thème sombre n'est pas une inversion.

| Rôle | Clair | Sombre | Usage |
| --- | --- | --- | --- |
| background.canvas | #EBEBDD | #161316 | Fond principal |
| background.surface | #FAFAF7 | #211F22 | Cartes et surfaces |
| background.subtle | #F5F5EF | #2B292D | Fond secondaire |
| background.navigation | #26303B | #1D252E | Navigation |
| text.primary | #26303B | #EBEBDD | Titre, corps, valeurs |
| text.secondary | #536474 | #BABABA | Légendes et aide |
| text.on-navigation | #EBEBDD | #EBEBDD | Texte sur navigation |
| border.default | #D1D1C3 | #403E43 | Séparateur décoratif |
| border.strong | #748290 | #77747B | Bordure fonctionnelle sur fonds testés |
| accent.primary | #FF6D29 | #FF6D29 | Action principale |
| accent.hover | #F05D1B | #FF8850 | Survol de l’accent |
| accent.foreground | #161316 | #161316 | Texte sur accent |
| status.success | #326E4F | #83C49C | Succès |
| status.danger | #A83E3E | #F29B94 | Erreur, danger |
| status.warning | #855A18 | #E5B76A | Avertissement |
| status.info | #466A8B | #92B9DE | Information |

| Nom | Hex | Usage |
| --- | --- | --- |
| Slate | #26303B | Structure, texte principal clair, navigation |
| Ivory | #EBEBDD | Canvas clair, texte principal sombre |
| Ember | #FF6D29 | Action principale, accent |
| Ink | #161316 | Canvas sombre, texte sur Ember |
| Silver | #BABABA | Texte secondaire sombre |

Gammes primitives :

| Famille | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Slate | #F0F2F4 | #DCE1E6 | #B5BFC9 | #8795A3 | #5C6D7E | #43515F | #26303B | #1D252E | #141A21 |
| Ivory | #FAFAF7 | #F5F5EF | #EBEBDD | #DDDDCC | #C6C6B4 | #A5A594 | #7D7D6D | #55554A | #30302A |
| Ember | #FFF3EB | #FFE3D2 | #FFC5A5 | #FFA47A | #FF8850 | #FF6D29 | #D94F12 | #AC3B0D | #792A0C |

Exemple de contrat CSS exhaustif des rôles sémantiques à intégrer dans variables.css (proposition ; aucun fichier source modifié).

Les [tokens CSS](../../../../code/frontend/src/styles/tokens/index.css) et les thèmes [clair](../../../../code/frontend/src/styles/themes/light.css) et [sombre](../../../../code/frontend/src/styles/themes/dark.css) font référence pour les noms et les valeurs. Utiliser les rôles sémantiques préfixés par `--lf-` au lieu de recopier la palette.

La marque visible est **LandelaFinance** en Geist. Le mot-symbole reste provisoire. Aucun pictogramme de marque définitif n’est approuvé. Les titres d’onglet reprennent le titre de la vue suivi de « · LandelaFinance ».

Switch dans shell et accès selon réalisation ; libellé accessible « Thème sombre », état annoncé, clavier Espace/Entrée suivant contrôle. Persister choix non sensible localement, appliquer avant premier rendu; thème système si préférence non enregistrée (proposition à valider). En Figma Starter, quatre collections : 45 primitives, 16 Clair, 16 Sombre, 18 Géométrie. Les deux spécimens sont deux frames liées dans les deux sens, pas un changement de mode natif.

## 4. Typographie et chiffres

| Rôle | Taille px | Interligne px | Graisse | Usage |
| --- | --- | --- | --- | --- |
| Display | 40 | 48 | 600 SemiBold | Montant dominant |
| Heading 1 | 32 | 40 | 600 SemiBold | Titre de page unique |
| Heading 2 | 24 | 32 | 500 Medium | Titre de section |
| Heading 3 | 18 | 26 | 500 Medium | Sous-section |
| Body | 14 | 22 | 400 Regular | Texte et libellés |
| Caption | 12 | 18 | 400 Regular | Contexte secondaire |

Geist dans l'UI ; fallback system-ui si indisponible. Champs/boutons Body 14/22. Labels ≥12/18. font-variant-numeric: tabular-nums pour montants (prescription CSS, non vérifiée dans Figma). Alignement des chiffres à droite; espace pour milliers, virgule décimale en FR, code devise explicite : 1 240,00 USD, 95 000 CDF (fictifs). Respecter précision de DEVISES/MontantInput ; ne pas modifier valeur stockée. Séparer unité, période, agrégat et taux. Aucune somme nominale USD + CDF.

## 5. Grille et dimensions

| Repère | Largeur de frame px | Colonnes | Marge px | Gouttière px |
| --- | --- | --- | --- | --- |
| Desktop | 1440 | 12 | 32 | 24 |
| Tablette | 768 | 8 | 24 | 16 |
| Mobile | 390 | 4 | 16 | 16 |

Base 4 px : 4/8/12/16/20/24/32/40/48/64. Utiliser uniquement cette échelle pour padding, gaps, marges sauf dimensions explicites. Radius contrôle 6, conteneur 8, modale 12, switch/avatars complet. Lucide 16/20/24 px, trait 1,75 px. Pas de logo non approuvé; mot-symbole LandelaFinance provisoire.

**Grille de la structure commune.** À partir de 1 024 px, la barre latérale mesure 240 px et le contenu dispose de 12 colonnes. De 768 à 1 023 px, la barre mesure 216 px et le contenu dispose de 8 colonnes. Sous 768 px, la grille comporte 4 colonnes avec une barre basse. Repères Figma 1440/768/390. Test 320 px. Panneau padding 24 desktop, 16 mobile ; sections gap 24/32 px. Contrôle 40 px min desktop, cible tactile ≥44 px mobile, label au-dessus; focus visible 2 px et suffisamment contrasté. Ligne registre 48 px min, en-tête 40 px. Modale max 480–640 px (720 px pour formulaire complexe); sur mobile largeur utile, scroll interne, actions atteignables.

## 6. Contrats de composants et migration des pages

- Bouton primaire Ember + Ink; survol accent.hover. Secondaire surface et border.strong/text.primary; lien text.primary souligné ou accent fonctionnel avec contraste valide. Danger text/status.danger + libellé explicite; si fond danger, vérifier foreground séparément. Jamais blanc sur orange.
- Champ : label persistant, aide et erreur dessous, border.strong et focus indépendant; required/aria-invalid/aria-describedby si applicable. Montant et devise associés. Placeholder ne remplace pas label.
- Attente : skeleton sobre seulement pour contenu connu ou chargement local annoncé, pas de faux chiffre; conserver contexte si stale avec indication. Vide ≠ zéro ≠ indisponible. Erreur avec cause et Réessayer quand prévu; bloquer double soumission, garder saisie et position.
- Registre : table sémantique desktop, montant à droite, en-têtes explicites. Mobile liste structurée ou scroll horizontal dans région nommée; pas de perte de colonne ni débordement global.
- Dialogues : cible, conséquence, motif si requis, Annuler secondaire, CTA explicite et danger si irréversible; focus initial, trap, Échap quand non en cours, retour focus, jamais succès avant serveur.
- Graphiques : axe/unité, légende et valeurs, tableau alternatif, catégories nommées. Pas de 3D/gradient, ratio nul si dénominateur absent interdit, pas de taux inventé.
- Feedback : texte et statut près de l'action; role=status si informatif, role=alert si erreur; pas d'annonce répétitive.

## 7. Contrastes
| Combinaison | Clair (:1) | Sombre (:1) | Minimum visé (:1) |
| --- | --- | --- | --- |
| Texte principal | 11,13 | 11,98 | 4,5 |
| Texte secondaire | 5,07 | 7,42 | 4,5 |
| Succès | 5,02 | 7,09 | 4,5 |
| Danger | 5,10 | 6,79 | 4,5 |
| Avertissement | 5,03 | 7,76 | 4,5 |
| Information | 4,73 | 7,01 | 4,5 |
| Bordure forte | 3,27 | 3,13 | 3,0 |
| Ink sur Ember | 6,56 | 6,56 | 4,5 |
| Ink sur survol | 5,52 | 7,81 | 4,5 |
| Ivory sur navigation | 11,13 | 12,87 | 4,5 |

Mesure minimale sur canvas/surface/subtle pour texte et statuts, accent/navigation sur leurs fonds respectifs. Les couples testés passent les seuils visés. border.default décorative; border.strong mesurée sur les trois fonds, pas toute combinaison. Vérifier nouveaux focus, liens, survols, danger rempli. Une couleur n'est jamais seule pour informer. Les contrastes ne prouvent pas conformité WCAG complète.

## 8. Critères d'acceptation communs — bloquants

- [ ] Deux thèmes cohérents, switch et persistance selon décision technique. Aucun hex local sauf tokens/illustrations de référence.
- [ ] 1440, 768, 390, 320 px et zoom 200 % : pas de chevauchement, texte/valeur coupés, scroll global horizontal; labels longs.
- [ ] Tab/Shift+Tab, focus, titres h1/h2, accès contenu, lecteur d'écran, actions clavier et labels liés aux erreurs; pas de dépendance couleur seule.
- [ ] Chargement, erreur, vide, valeur nulle/zéro, réussite, pending et double clic ; refus jamais présenté comme succès.
- [ ] Respect routes, APIs, utilitaires montant et règles métier; pas de nouvelle donnée/calcul/conversion non validés. Préserver motifs et historique.
- [ ] Figma : styles/variables liés, auto-layout, pas de texte aplati; comparer les captures en clair et sombre contre référence.

## 9. Limites
Aucune maquette métier finale ni bibliothèque exhaustive de composants n'a été validée. Les 27 spécimens d'icônes (9 × 3), styles texte/grille et deux thèmes sont des fondations. Les placements, contrôles détaillés et navigation devront être validés. Les montants de démonstration sont fictifs. La charte et ce contrat ne se substituent pas aux règles métier.
