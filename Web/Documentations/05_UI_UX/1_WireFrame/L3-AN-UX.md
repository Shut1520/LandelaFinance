# L3-AN-UX — Wireframes des analyses avancées et des rapports

Lot 3 — UC-053 à UC-056. Les écrans sont réalisés en React directement depuis le contrat
`openapi.yaml` 1.4.0 (les maquettes Figma ne sont plus produites) ; ce document décrit leur
structure, leurs états et les règles affichées. Le paquet UX reste `partiel` tant qu’aucune
maquette validée n’existe.

## Direction et canevas

- Reprendre les fondations FinTrack : papier, encre bleue pour les actions, graphite pour les
  montants ; Literata pour les titres, Schibsted Grotesk pour le texte. Canevas ordinateur
  1280 px et téléphone 390 px.
- Aucun montant n’est calculé côté interface : totaux, pourcentages, variations, classements
  et constats viennent du serveur. Une conversion indisponible s’affiche « Taux manquant »,
  jamais comme un zéro.
- Les indicateurs comportementaux sont des constats factuels justifiés (EF-AN-010) : l’écran
  ne juge jamais une dépense « inutile », et l’absence de budget ou de prévision est dite
  explicitement (« Non calculées ») plutôt que masquée.

## 1. Habitudes et comparaison — `/analyses/habitudes` (UC-053, UC-054)

**Entrées API :** ANA-02 (habitudes), ANA-03 (comparaison).

**Structure**

1. Section « Petites dépenses et dépenses répétitives » : sélecteur de période (défaut :
   paramètre `periode_defaut`), seuil optionnel en devise de référence (vide = paramètre
   `seuil_petite_depense`, semé à 5,00) ; cartes seuil appliqué, dépenses nettes de la
   période, cumul des petites dépenses (pourcentage et badge « Cumul significatif » quand
   la règle du contrat est remplie : au moins 3 dépenses et 5 % du total) ; tableau par
   catégorie (nombre, total, part, significativité) ; tableau des dépenses répétitives
   (description normalisée, catégorie, occurrences, total, moyenne, écart moyen en jours,
   première et dernière dates) ; constats du serveur. Les dépenses non converties sont
   comptées dans une ligne d’état, jamais valorisées.
2. Section « Comparer deux périodes » : dates de référence (A) et comparée (B), proposées
   par défaut au mois précédent et au mois courant, groupement Catégorie/Nature/Compte ;
   bouton « Proposer la période équivalente » (même durée juste avant B, EF-AN-006), toujours
   modifiable ensuite. Cartes totaux A/B/variation, tableau des lignes (montants A et B,
   variation et pourcentage, classe, rang, badge « Plus forte hausse », dépassement de la
   catégorie quand il existe), bloc « Plus forte hausse », ventilation réelles / dont
   planifiées / dont non planifiées / prévisionnelles (restant à payer) avec sa justification,
   tableau des dépassements avec mention « récurrent », constats.

**États :** chargement, erreur avec réessai, période incomplète ou dates incohérentes
(message sans appel), seuil invalide (erreur près du champ, pas d’appel), listes vides
(« Aucune petite dépense… », « Aucune dépense répétitive détectée… »).

## 2. Bilan mensuel — `/rapports/mensuel` (UC-055)

**Entrée API :** RAP-01.

**Structure**

1. Sélecteur de mois (`AAAA-MM`, défaut : mois courant du navigateur).
2. Cartes revenus, dépenses nettes, épargne nette, solde du mois et taux d’épargne
   (`épargne / revenus`, « — » si revenus nuls ou non convertibles). Les chiffres sont
   identiques au tableau de bord pour le même mois (CA-RA-01).
3. Répartitions par catégorie et par nature avec parts du total.
4. Budgets applicables au mois (libellé, portée, période, dépense/limite/consommation dans
   la devise du budget, limites par catégorie) et dépassements (avec mention récurrente).
5. Comparaison avec le mois précédent (totaux revenus/dépenses/épargne et lignes par
   catégorie) et constats du serveur.

## 3. Synthèse annuelle — `/rapports/annuel` (UC-056)

**Entrée API :** RAP-02.

**Structure**

1. Sélecteur d’année (défaut : année courante).
2. Cartes totaux annuels (revenus, dépenses nettes, épargne, solde, taux d’épargne annuel).
3. Tableau des douze mois (janvier à décembre : revenus, dépenses, épargne, solde, taux).
4. Répartition annuelle par catégorie et par nature avec parts du total.
5. Comparaison avec l’année précédente (totaux et catégories) et constats.
   Les budgets annuels ne sont pas proratisés : ils restent dans le bilan mensuel.

**Adaptation mobile :** cartes empilées, tableaux à défilement horizontal avec en-têtes de
lignes (`<th scope="row">`), libellés de champs systématiques, navigation « Rapports » en
plus du lien « Habitudes et comparaison » depuis la page Analyses et dans le menu « Plus ».

**Alignement du contrat (11/12/2026, openapi.yaml 1.4.0) :** `LigneAnalyse` expose `groupe`,
`libelle` et `pourcentage` (INC-19 résolu, repli local conservé pour d’anciennes réponses) ;
ANA-03 porte la plus forte hausse (INC-20 résolu) ; les dépenses des rapports, du tableau de
bord et des budgets sont nettes des remboursements (INC-33 corrigé). Le taux historisé
(INC-21) et les budgets multi-devises (INC-35) restent différés et ne sont pas suggérés par
l’interface ; l’export PDF est au lot 5.
