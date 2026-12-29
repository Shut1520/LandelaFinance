# Doublons potentiels — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /doublons
**Source historique :** [Web/code/frontend/src/pages/doublons/PageDoublons.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/doublons/PageDoublons.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

[Page en cours de refonte](../../../../../code/frontend/src/pages/doublons/PageDoublons.jsx)

## 1. Intention et limite fonctionnelle

Décider sur une paire réellement signalée en comparant les valeurs, sans fusion automatique. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête 12 col; une paire par conteneur 12 col; deux panneaux 6 col de largeur identique avec mêmes champs, actions en pied; signalement et raison au-dessus. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : panneaux 4+4; mobile : panneaux empilés A puis B, mêmes labels et ordre; action fusion en bas après comparaison. |
| Action dominante | Fusionner (seulement après confirmation); conserver distinctes en alternative |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Montrer 'Opération conservée' et 'Opération comparée' sans présumer que la seconde est une erreur. Afficher les mêmes champs dans les deux panneaux et un lien vers chaque détail. Le serveur présente le plus petit identifiant comme opération conservée en cas de fusion. La similarité de description renforce le signalement et reste facultative.
2. Dialoguer avant fusion : indiquer opération maintenue et champs reportables; seuls les champs renseignés et compatibles sont sélectionnables. La réponse des doublons inclut la note existante pour permettre sa prévisualisation. La catégorie doit être active, et la catégorie et la nature doivent être compatibles avec le type des deux opérations. Le montant conservé est affiché tel que fourni par le serveur.
3. Décision de ne pas fusionner distincte et non destructive; conserver données tant que backend n'a pas répondu. Compter uniquement les anomalies réelles.
4. Ne pas remplacer une fusion par suppression directe; garder traçabilité et historique conformément aux règles métier.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Paires USD et CDF, descriptions longues et valeurs absentes. Une paire réelle est toujours dans une seule devise.
- [ ] Annuler le dialogue ne change ni la paire ni les données.
- [ ] En cas de refus serveur, message dans le dialogue et choix conservés.
- [ ] Liste vide sans simulation de doublons.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.

## 7. Recette de la phase 5.6

Les [aperçus Storybook](../../../../../code/frontend/src/pages/doublons/Doublons.stories.jsx) montrent la comparaison sur les trois formats, les états de liste, le report de champs et les deux décisions. Les tests applicatifs vérifient le choix explicite, le retour à la comparaison sans requête et la conservation des cases en cas de refus. Le test de l’API couvre la note dans la réponse de liste et son report après fusion.

Le contrôle Chromium du build couvre six largeurs de 320 à 1 440 px dans les deux thèmes, avec une paire USD et une paire CDF. Le dialogue est ouvert avec une note longue sélectionnée. Le retour à la comparaison rend le focus au déclencheur sans envoyer de décision. Les essais manuels au lecteur d’écran et à 200 % de zoom restent à faire.
