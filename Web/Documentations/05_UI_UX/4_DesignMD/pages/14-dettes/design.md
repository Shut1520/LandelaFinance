# Dettes et créances — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /dettes
**Source :** [Web/code/frontend/src/pages/dettes/PageDettes.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/dettes/PageDettes.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Différencier ce que l’utilisateur doit de ce qui lui est dû, puis enregistrer un remboursement dans le bon compte. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête 12 col; sélecteur Dettes/Créances et filtre statut; formulaire nouvelle dette/créance 5 col; liste engagements 7 col; détail/versement sous carte. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : filtre et création sur 8 col; mobile : distinction Dette/Créance en onglets, cartes montant restant/échéance/tiers et formulaire repliable. |
| Action dominante | Nouvelle dette / Nouvelle créance selon sens |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. La création indique le compte à créditer pour une dette ou le compte à débiter pour une créance. Le formulaire de création du tiers est indépendant et sélectionne immédiatement le tiers créé. La devise doit être détenue par le compte choisi.
2. Chaque carte affiche le tiers, le type, le statut, les dates disponibles, le montant initial, le total remboursé et le restant. Le service expose ces soldes et l’identifiant de l’opération initiale. Le journal Transactions conserve le détail des opérations, accessible par le lien d’origine et le lien du remboursement confirmé. L’API actuelle ne fournit pas le journal complet par engagement.
3. Le remboursement d’une dette débite le compte choisi. Celui d’une créance le crédite. Le serveur enregistre les deux sous le type Remboursement de dette ou créance. Les créances remboursées restent distinctes des revenus.
4. Le total remboursé correspond à la différence exacte entre le montant initial et le restant renvoyés par le serveur, dans la devise d’origine. Lorsqu’une autre devise est choisie, le serveur applique le taux courant. En cas de dépassement, il refuse le remboursement par défaut.
5. Prévenir ambiguïté entre montant initial et restant; libellés positifs 'À payer' / 'À recevoir' même si couleur sémantique.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester dette et créance même tiers, remboursement partiel/total vers chaque type de compte.
- [ ] Tester montant excédant le restant ou rejet serveur : pas de modification optimiste irréversible.
- [ ] Un engagement soldé conserve historique; ne pas le retirer sans possibilité de retrouver statut.
- [ ] État vide du filtre avec accès au formulaire de création.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.

## 7. Recette de la phase 5.14

- Quinze stories couvrent les formats, le filtre de statut, la création avec un nouveau tiers, les remboursements partiels ou totaux, le versement reçu dans une autre devise, le dépassement du restant et les états du registre.
- Chromium a vérifié les dettes, les créances et la vue sans compte actif en clair et en sombre à 320, 390, 667, 768, 1024 et 1440 px. La création et le registre passent côte à côte à partir de 1100 px.
- Les tests de l’application couvrent la sélection immédiate du tiers créé et deux remboursements successifs avec deux clés d’idempotence distinctes. Le lecteur d’écran et le zoom à 200 % restent à vérifier manuellement.
