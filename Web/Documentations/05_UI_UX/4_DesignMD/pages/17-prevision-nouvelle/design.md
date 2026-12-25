# Nouvelle prévision — spécification design

**Version :** 1.0 · **Statut :** Spécification cible du redesign, non encore maquettée ni validée écran par écran.
**Route / état :** /previsions/nouvelle
**Source :** [Web/code/frontend/src/pages/previsions/PagePrevision.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/previsions/PagePrevision.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Créer une dépense future estimée ou précise, éventuellement récurrente, sans transaction réelle. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | Retour + titre 12 col; formulaire 8 col, récapitulatif proposé 4 col; groupes identité, montant/devise/estimation, compte/date, récurrence, frais prévus. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : récapitulatif sous formulaire 8 col; mobile : groupe date, fréquence et jours conditionnels en pile; frais répétés avec libellé + montant + retirer. |
| Action dominante | Enregistrer la prévision |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Libellé max 100, montant prévu, devise, estimation oui/non, catégorie et compte suggéré facultatif, date d'échéance; expliquer compte suggéré non débité.
2. Récurrence optionnelle : fréquence, jour du mois quand applicable, règle jour inexistant, règle non ouvré, première/dernière échéance (vide sans fin). Conserver choix légitimes du backend.
3. Frais prévus : libellé et montant par ligne, Ajouter frais/Retirer; distinguer total et frais si API fournit; aucun frais vide enregistré. Ne pas calculer un débit à ce stade.
4. Présenter une synthèse de l'échéance et de la portée sans promettre calendrier exact si non disponible; retour liste secondaire; en attente pas de double envoi.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester une dépense simple, estimée, jour 31, week-end, récurrence sans fin.
- [ ] Tester compte non choisi et mauvais montant : erreur accessible, saisie préservée.
- [ ] Enregistrement ne modifie pas le solde ou les statistiques réelles.
- [ ] Les champs de récurrence sont cachés/inactifs si non choisis.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.
