# Synthèse annuelle — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /rapports/annuel
**Sources :** [page](../../../../../code/frontend/src/pages/rapports/PageSyntheseAnnuelle.jsx) et [vue](../../../../../code/frontend/src/pages/rapports/SyntheseAnnuelle.jsx).
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Comparer mois par mois et comprendre le bilan sur une année civile, avec export. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête/onglets rapports 12 col; année et exports 12 col; résumé 12 col; tableau mensuel 12 col; répartition 6+6; comparaison avec année précédente. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : registre 8 col horizontal contrôlé si nécessaire; mobile : le registre garde ses six colonnes dans une zone nommée et défilable au clavier; le résumé reste au-dessus. |
| Action dominante | Choisir l’année; Exporter PDF ou XLSX |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Année valide entre 1 et 9999 conformément au code; résumé annuel selon API. Registre mois par mois : mois, revenus, dépenses nettes, épargne nette, solde, taux épargne.
2. Le registre affiche les douze mois renvoyés par l’API. Les montants à zéro restent chiffrés, et une conversion ou un taux indisponible reçoit un libellé. L’API ne fournit pas de marqueur d’activité pour distinguer les deux cas où un mois totalise zéro. Tableau de répartition annuelle catégorie/nature, parts; aucune somme entre CDF/USD sans référence.
3. Comparaison avec l’année précédente avec les années A et B issues de l’API, les écarts signés B moins A et le pourcentage sur la base A. Une base nulle est indiquée. Pour l’année 1, la comparaison avec une année précédente est indisponible.
4. Export PDF ou XLSX de l’année affichée. Le champ et les deux exports sont désactivés pendant le téléchargement. Le retour indique la remise du fichier au navigateur ou l’erreur. La navigation entre mensuel et annuel identifie la vue active.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Année invalide : message associé au champ et exports désactivés. Un échec de rafraîchissement conserve uniquement les données de l’année affichée et les signale.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester années sans activité, frontière janvier/décembre, valeurs négatives et taux épargne indisponible.
- [ ] Tester année invalide et bascule de vue; les anciennes données ne sont pas affichées sous nouveau titre sans signalement.
- [ ] Tester export réussi/échoué sans double envoi.
- [ ] Aucune perte de colonnes en mobile.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.
