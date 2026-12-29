# Analyses — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /analyses
**Sources :** [Analyses.jsx](../../../../../code/frontend/src/pages/analyses/Analyses.jsx) et [PageAnalyses.jsx](../../../../../code/frontend/src/pages/analyses/PageAnalyses.jsx).
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Repérer où part l’argent, grâce à une ventilation des dépenses sur une période et un regroupement contrôlé. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête 12 col + Habitudes; filtres période/grouper par/net 12 col; total principal 4 col et constat/ ventilation 8 col; détail en registre 12 col. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : filtres 8 col empilés, total et ventilation pleine largeur; mobile : choix période puis regroupement et net, liste de postes avec montant/part. |
| Action dominante | Choisir la période et le regroupement; Habitudes → /analyses/habitudes |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Regrouper les dépenses par catégorie, nature, compte ou mois. La consultation est nette par défaut. Décocher « Déduire les remboursements » demande les dépenses brutes. Une période personnalisée requiert deux dates dans l’ordre, avec égalité autorisée.
2. Indiquer les dates effectives renvoyées par le service, le regroupement et le mode au-dessus des résultats. Une réponse ne s’affiche que pour la sélection qui l’a produite.
3. Afficher les montants dans la devise de référence utilisée par le service. Un montant absent à cause d’un taux manquant est distinct d’un montant nul. Un total nul ou négatif ne fournit pas de part exploitable. Un registre vide indique qu’aucune dépense ne correspond à la période.
4. Le service trie les postes par montant décroissant et fournit les parts arrondies à deux décimales. Le détail conserve ces valeurs, y compris les parts négatives ou supérieures à 100 %. Le calcul d’affichage historique s’applique uniquement aux anciennes réponses qui omettent le champ de part. Il utilise les montants déjà convertis par le service.
5. Les barres représentent jusqu’à trois postes du classement lorsque toutes les parts sont disponibles et se situent entre 0 et 100 %. Le tableau sémantique donne toutes les lignes. La route de ventilation ne renvoie pas de constats éditoriaux. Le lien « Habitudes et comparaison » ouvre les analyses complémentaires.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [x] Tester regroupement, net/brut, taux manquant, aucune dépense et fort poste dominant.
- [x] Afficher les parts du service à deux décimales sans les borner. Couvrir un total nul, un taux manquant et des parts hors de 0 à 100 %.
- [x] Le registre présente toutes les lignes, y compris lorsque le graphique ne peut pas représenter leurs parts.
- [x] Les barres utilisent la couleur sémantique d’information.

Le test clavier vérifie que le registre reçoit le focus. Les tests d’intégration vérifient l’absence de requête pour une plage inversée et l’envoi explicite du mode brut.

## 6. Définition de terminé

- [x] Contrôler six largeurs de 320 à 1440 px en clair et sombre avec les deux dates personnalisées et des libellés longs. Aucun défilement horizontal dans Chromium sur les données de recette.
- [ ] Vérifier le zoom natif à 200 % et un parcours avec un lecteur d’écran.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [x] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [x] Tests existants conservés et enrichis, données de test anonymes.
