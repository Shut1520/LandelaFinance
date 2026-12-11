# L3-PV-UX — Wireframes des prévisions et récurrences

Lot 3 — UC-048 à UC-051. Les écrans sont réalisés en React directement depuis le contrat
`openapi.yaml` 1.3.0 (les maquettes Figma ne sont plus produites) ; ce document décrit leur
structure, leurs états et les parcours couverts. Le paquet UX reste `partiel` tant qu’aucune
maquette validée n’existe.

## Direction et canevas

- Reprendre les fondations FinTrack : papier, encre bleue pour les actions, graphite pour les
  montants, surligneur pour l’état actif ; Literata pour les titres, Schibsted Grotesk pour le
  texte. Canevas ordinateur 1280 px et téléphone 390 px (`/previsions`, liste en une colonne
  sous 800 px).
- Une prévision n’est jamais présentée comme de l’argent dépensé : le montant prévu, l’estimation
  éventuelle, le déjà réglé, le reste à régler et le dépassement sont affichés dans la devise de
  la prévision ; le compte suggéré est une proposition, jamais un débit.
- Chaque écran prévoit les états chargement, erreur (message près du formulaire), vide, envoi en
  cours ; les actions sont désactivées pendant l’envoi et les créations (PRV-02, PRV-09) sont
  idempotentes.

## 1. Liste des prévisions — UC-049 à UC-051

**Entrées API :** PRV-01 (liste filtrable par état et dates effectives), PRV-10 (occurrences à
venir, matérialisées à la demande), PRV-05 à PRV-09 (actions par carte).

**Structure**

1. En-tête « Prévisions » et bouton « Nouvelle prévision ».
2. Section « Occurrences à venir » : fenêtre `du`/`au` et bouton d’affichage ; le résultat liste
   les dates théoriques matérialisées (aucune dépense créée). La fenêtre est bornée par le
   contrat (366 jours, 500 occurrences) — le refus éventuel s’affiche dans la section.
3. Filtres : état (Prévue, Réalisée, Annulée, Reportée, En retard) et bornes de dates effectives.
4. Cartes : libellé, badge d’état, mention « Montant estimé » si estimation, échéance effective
   (avec l’origine en cas de report), montant prévu, catégorie, compte suggéré, déjà réglé / reste
   à régler / dépassement quand un règlement existe, récurrence (fréquence, jour du mois, fin,
   état), frais prévus et réels.
5. Actions selon l’état (prévision ouverte uniquement) : Modifier (écran 2), Suspendre/Reprendre
   la récurrence, Réaliser (paiement réel : compte, montant payé maintenant, devise débitée, nature,
   date, taux ponctuel, frais réels), Reporter (nouvelle échéance), Annuler (motif, portée
   « cette occurrence » ou « et les suivantes » pour une récurrence).

**Adaptation mobile :** cartes empilées, actions en pleine largeur accessible par repli
(`<details>`), formulaires en une colonne.

## 2. Créer ou modifier — UC-048 / UC-049

**Entrées API :** PRV-02 (création, idempotente) et PRV-04 (modification).

**Structure**

1. Libellé, montant prévu, devise (grisée en modification : non modifiable), case « Montant
   estimé », catégorie de dépense, compte suggéré (optionnel), échéance.
2. Bloc récurrence (case à cocher en création) : fréquence, jour du mois (mensuelle), règle de
   jour absent (mensuelle/annuelle), règle de jour non ouvré, première échéance, fin éventuelle.
   En création, l’échéance est alors dérivée de la première occurrence.
3. Frais prévus (création uniquement, l’API ne les modifie pas) : lignes libellé/montant
   ajoutables et retirables.
4. En modification d’une occurrence de récurrence : portée explicite — « Cette occurrence » ou
   « Cette occurrence et les suivantes » ; la case « Modifier la règle de récurrence » n’apparaît
   qu’avec la seconde portée. Les dépenses réelles passées ne sont jamais modifiées.

**Alignement du contrat (11/12/2026, openapi.yaml 1.3.0) :** le schéma `Prevision` expose
`montant` + `estimation`, `compte_suggere_id`, `date_theorique`/`date_ajustee` et les totaux
`montant_paye`/`montant_restant`/`depassement` ; PRV-10 matérialise les occurrences dans une
fenêtre bornée (INC-27) ; PRV-09 distingue le montant payé maintenant de la devise débitée
(INC-28). La répartition d’une dépense entre plusieurs prévisions (EF-PV-003) reste différée
(INC-30) et n’est pas suggérée par l’interface.
