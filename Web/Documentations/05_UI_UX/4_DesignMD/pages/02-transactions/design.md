# Transactions — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /transactions
**Source historique :** [Web/code/frontend/src/pages/historique/PageTransactions.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/historique/PageTransactions.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

[Page en cours de refonte](../../../../../code/frontend/src/pages/historique/PageTransactions.jsx)

## 1. Intention et limite fonctionnelle

Retrouver une transaction, comprendre sa nature et accéder à son historique sans effacer une trace. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | Titre dans le contenu, action « Nouvelle opération » dans le bandeau global et recherche sur 6 colonnes. registre 12 col (Date / Libellé / Type / Montant / Actions), montants alignés à droite; pagination au pied. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : registre avec libellé extensible; mobile : ligne en liste, date/type sous libellé, montant à droite, Détail/Annuler explicites; pas de débordement horizontal du document. |
| Action dominante | « Nouvelle opération » dans le bandeau ou « Saisir » dans la barre mobile ouvre /operations/nouvelle. |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Recherche libellée « Rechercher » sur description/note; conserver la valeur pendant le chargement et au retour du détail. « Effacer » rétablit la liste complète. Distinguer une recherche sans résultat d’un historique vide.
2. Présenter type en libellé humain, statut annulé visible sans couleur seule; rendre Annuler disponible seulement pour ACTIVE; Détail vers /transactions/:id.
3. Afficher plus ajoute les éléments à la liste sans la remplacer; désactiver pendant chargement; préserver position. Les colonnes restent stables.
4. Annulation : dialogue avec conséquences et possibilité d’annulation fournies par le serveur, motif obligatoire (500 caractères max), confirmation explicite irréversible; bouton final danger « Annuler définitivement »; ne pas supprimer la ligne historique.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester recherche sans résultat et suppression du filtre; pas de données factices.
- [ ] Contrôler ouverture du détail par lien, pas seulement clic sur ligne.
- [ ] La confirmation est désactivée sans motif et case; en erreur, garder dialogue et saisie.
- [ ] Au retour de détail, visibilité des transactions annulées et contexte de recherche à préserver si possible.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.

## 7. Recette de la phase 5.2

La [revue des composants](../../../../../code/frontend/src/pages/historique/Transactions.stories.jsx) couvre les trois formats, le chargement, les erreurs, les listes vides, la recherche, la pagination et la confirmation. Les exemples visuels utilisent des données fictives. Les tests applicatifs vérifient le retour au filtre après le détail, l’ajout d’une page et la conservation du motif après un refus du serveur.

Le contrôle Chromium de la compilation vérifie sept largeurs de 320 à 1 440 px dans les deux thèmes. Il couvre le passage du registre à la liste, les descriptions longues, l’absence de débordement et les cibles de 44 px des actions. La recette manuelle au lecteur d’écran et à 200 % de zoom reste à faire.
