# Comptes — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /comptes
**Source historique :** [Web/code/frontend/src/pages/comptes/PageComptes.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/comptes/PageComptes.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

[Page Comptes](../../../../../code/frontend/src/pages/comptes/PageComptes.jsx)

## 1. Intention et limite fonctionnelle

Consulter le patrimoine des comptes actifs et les soldes de chaque compte par devise. Le type, l’état et le badge Épargne permettent d’identifier chaque compte. Les règles métier, les calculs, les motifs et l’historique restent gérés par le contrat existant.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête + Nouveau compte 12 col; synthèse patrimoine 12 col; onglets Actifs/Désactivés/Tous; table 12 col (Compte, une colonne par devise, actions). |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : mêmes colonnes si lisibles; mobile : une ligne carte de compte, USD puis CDF en lignes, type/état sous nom, actions secondaires explicites. |
| Action dominante | Nouveau compte → /comptes/nouveau |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Nom, type, indicateur épargne et état; montant USD/CDF séparé; un tiret pour devise non tenue avec libellé accessible, zéro affiché seulement si valeur réelle zéro.
2. La synthèse porte sur les comptes actifs, épargne comprise, quel que soit le filtre du registre. Afficher les soldes par devise et reprendre le total de référence lorsqu’il est fourni. Proposer de fixer le taux si la conversion manque. L’API de patrimoine ne ventile pas les fonds disponibles et l’épargne. Le badge Épargne identifie les comptes concernés.
3. Les filtres Actifs, Désactivés et Tous conservent leur sélection dans l’adresse. Pagination « Afficher plus » sans retour en haut.
4. Mouvements et Modifier via routes de compte; Désactiver avec motif facultatif et explication de conservation historique; Réactiver distinct. Pas de bouton Supprimer définitif.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester compte Airtel Money USD/CDF, compte CDF uniquement, compte épargne, compte désactivé.
- [ ] Pas de mouvement possible sur compte désactivé. L’historique reste accessible.
- [ ] Dialogues confirmation correctement libellés avec nom du compte.
- [ ] Absence de taux n'empêche pas lecture des soldes en devise originale.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.

## 7. Vérifications de la phase 5.7

- Neuf stories couvrent les trois formats, le taux manquant, le registre vide, le chargement, l’erreur, la réactivation et la confirmation de désactivation. Le contrôle automatisé d’accessibilité ne relève aucune violation sur ces stories.
- Chromium vérifie le tableau à partir de 768 px et les cartes en dessous, aux largeurs 320, 390, 667, 768, 1024 et 1440 px dans les deux thèmes. Les données de démonstration tiennent sans défilement horizontal et les actions testées atteignent 44 px de hauteur.
- Les tests de l’application vérifient notamment le périmètre des soldes, le taux indisponible, la différence entre zéro et devise absente, ainsi que les actions et les refus de l’API. Le zoom à 200 % et la recette au lecteur d’écran restent à vérifier manuellement.
