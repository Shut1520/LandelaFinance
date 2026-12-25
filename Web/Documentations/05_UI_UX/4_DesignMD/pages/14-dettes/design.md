# Dettes et créances — spécification design

**Version :** 1.0 · **Statut :** Spécification cible du redesign, non encore maquettée ni validée écran par écran.
**Route / état :** /dettes
**Source :** [Web/code/frontend/src/pages/dettes/PageDettes.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/dettes/PageDettes.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Différencier ce que l’utilisateur doit de ce qui lui est dû, puis enregistrer un remboursement dans le bon compte. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête 12 col; sélecteur Dettes/Créances et filtre statut; formulaire nouvelle dette/créance 5 col; liste engagements 7 col; détail/versement sous carte. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : filtre et création sur 8 col; mobile : distinction Dette/Créance en onglets, cartes montant restant/échéance/tiers et formulaire repliable proposé. |
| Action dominante | Nouvelle dette / Nouvelle créance selon sens |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Tier/personne, compte, devise, montant, date, échéance; création rapide de tiers dans groupe indépendant. Dette ≠ créance; ne pas utiliser uniquement rouge/vert pour les différencier.
2. Carte : tiers, statut, montant initial, restant dû ou à recevoir et échéance si fournis; montrer paiements/remboursements dans l'ordre serveur.
3. Rembourser : compte, montant, devise; pour créance, compte destination explicite (espèces, Airtel Money ou épargne par ex.), le remboursement reçu génère automatiquement revenu associé selon règle métier; pas de revenu additionnel manuel.
4. Pour dette payée, indiquer sortie du compte; montant remboursé et restant en monnaie originale; tenir compte d'une conversion réellement fournie, pas de taux inventé.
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
- [ ] État vide du filtre avec lien de création.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.
