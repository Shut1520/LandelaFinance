# Plus — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /plus
**Sources :** [page](../../../../../code/frontend/src/pages/PagePlus.jsx) et [destinations](../../../../../code/frontend/src/layouts/navigation.js).
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Accéder aux modules secondaires depuis la barre mobile, sans inventer de nouvelles destinations. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | Sur desktop : 2 colonnes de liens 6+6 si consultation directe, pas deuxième sidebar; en-tête Plus et regroupement logique proposé; déconnexion en bas. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Dès 768 px, les quatre groupes occupent deux colonnes. Sur téléphone, ils sont empilés dans le même ordre. Chaque lien a une hauteur minimale de 48 px, avec libellé et chevron. |
| Action dominante | Choisir une destination |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Liens existants : À qualifier, Doublons, Taux de change, Catégories, Épargne, Dettes et créances, Budgets, Prévisions, Alertes, Analyses, Habitudes et comparaison, Rapports, Sauvegardes, Paramètres.
2. Regroupements : Organiser (À qualifier, Doublons, Catégories, Taux), Planifier (Épargne, Dettes, Budgets, Prévisions), Comprendre (Alertes, Analyses, Habitudes, Rapports, qui ouvre le bilan mensuel), Système (Sauvegardes, Paramètres). Aucun libellé décoratif superflu.
3. Chaque ligne est un lien accessible, icône facultative Lucide, pas d'icône seule; état actif dans barre mobile. Déconnexion secondaire isolée sous les quatre groupes.
4. Pas de répétition des liens primaires Tableau/Transactions/Comptes si déjà dans barre; conserver navigation existante.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tous les liens pointent aux routes de App.jsx, pas de lien mort.
- [ ] Tester navigation clavier, retour mobile et zone tactile 44 px ou plus.
- [ ] Déconnexion appelle comportement existant sans effacer base; aucun accès aux données après fermeture de session.
- [ ] Tester écran 320 px et labels longs.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.
