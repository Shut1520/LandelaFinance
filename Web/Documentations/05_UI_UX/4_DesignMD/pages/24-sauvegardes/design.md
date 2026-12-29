# Sauvegardes — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** /sauvegardes
**Sources :** [page](../../../../../code/frontend/src/pages/sauvegardes/PageSauvegardes.jsx) et [vue](../../../../../code/frontend/src/pages/sauvegardes/Sauvegardes.jsx).
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Préserver la base et exporter l'historique sans masquer les risques d'une restauration. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête 12 col; sauvegardes 12 col (Fichier / Créée le / Type / Version / Taille / Actions), CTA créer; journal 12 col; export transactions 12 col. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : table scrollable dans région nommée; mobile : cartes fichier/date/version/taille, actions Télécharger et Restaurer éloignées; export en pile. |
| Action dominante | Créer une sauvegarde |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Liste : nom fichier, date, type, version, taille, identifiant et empreinte disponibles sur demande dans les détails du fichier. La progression, la remise du fichier au navigateur et les erreurs sont annoncées.
2. Restaurer : action danger, confirmation modale avec nom du fichier, effet du remplacement et création préalable de la sauvegarde de sécurité. Une erreur reste dans la modale. L’interface recharge ses données après confirmation du succès par le serveur.
3. Journal des restaurations : date, sauvegarde restaurée, sauvegarde sécurité, résultat; les références renvoient aux identifiants des fichiers. L’export CSV conserve le périmètre existant, jusqu’à 200 entrées de chaque registre.
4. Export transactions CSV/XLSX/PDF : période, compte, catégorie, type, statut; seulement format/filtre réellement supportés; dates présentes et ordonnées pour une période personnalisée. L’export reste distinct de la sauvegarde complète.
5. Ne pas exposer données, fichiers, clés ou informations sensibles en logs UI; pas d'upload inventé si code non prévu.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester liste vide, création échouée/ok, méta longue, téléchargement manquant.
- [ ] Test restauration annulée puis échec : rien n'est présenté comme restauré; succès selon API.
- [ ] Vérifier journal et formats exports sur filtres, dates invalides.
- [ ] Bouton Restaurer distinct visuellement et sémantiquement de Télécharger.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.
