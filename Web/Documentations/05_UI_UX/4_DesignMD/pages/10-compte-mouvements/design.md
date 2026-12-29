# Mouvements du compte — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /comptes/:id/mouvements
**Source :** [Web/code/frontend/src/pages/comptes/PageMouvements.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/comptes/PageMouvements.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Consulter le journal des mouvements d’un compte sur la période choisie, pour toutes les devises tenues ou pour une seule. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | Retour + titre dynamique 12 col; sélecteur de devise et solde si fourni 12 col; registre Date / Libellé / Montant; Afficher plus. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : registre 8 col; mobile : date et libellé à gauche, montant à droite; sélecteur pleine largeur, aucun total multidevise. |
| Action dominante | Changer la devise; Afficher plus |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Le nom et l’état du compte restent visibles. « Toutes les devises » affiche le relevé dans les devises d’origine. Le solde actuel s’affiche lorsque le filtre vise une seule devise, y compris lorsque le compte n’en tient qu’une. Il est indépendant de la période filtrée.
2. Respecter l’ordre du serveur. Chaque ligne affiche la date, le libellé et le montant dans sa devise d’origine. Le solde de départ est une ligne distincte. Les opérations annulées restent identifiées par le texte et leur montant est barré.
3. La période personnalisée exige deux dates dans l’ordre chronologique avant tout envoi. Indiquer les erreurs du compte, du relevé ou du filtre concerné. Distinguer le chargement du relevé vide.
4. La pagination conserve les lignes déjà reçues, y compris si la page suivante échoue. Le bouton reste en place à la fin des résultats pour préserver le focus. Le relevé est en lecture seule et permet de revenir à la liste des comptes.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester changement USD→CDF, compte désactivé, aucune ligne, liste longue.
- [ ] Absence de devise ne signifie pas montant zéro.
- [ ] Les montants longs restent lisibles et alignés à droite.
- [ ] Retour à la liste des comptes après consultation du relevé.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.

## 7. Recette de la phase 5.10

- Treize stories couvrent les formats, le compte désactivé, les filtres, le chargement, la liste vide, les erreurs et la pagination. L’audit automatisé d’accessibilité ne signale aucune violation.
- Chromium a vérifié le tableau et la liste à 320, 390, 667, 768, 1024 et 1440 px, dans les deux thèmes. Les montants restent alignés à droite, sans défilement horizontal aux largeurs testées.
- Les tests de l’application vérifient l’ordre des lignes, le filtre devise, les dates incomplètes ou inversées, le curseur de pagination et le relevé mobile d’un compte désactivé. Le lecteur d’écran et le zoom à 200 % restent à vérifier manuellement.
