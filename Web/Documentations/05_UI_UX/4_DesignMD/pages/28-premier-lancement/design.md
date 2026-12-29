# Premier lancement — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** État de GardeSession sans accès existant
**Sources :** [page](../../../../../code/frontend/src/pages/acces/PagePremierLancement.jsx), [vue](../../../../../code/frontend/src/pages/acces/PremierLancement.jsx) et [code de récupération](../../../../../code/frontend/src/pages/acces/CodeRecuperation.jsx).
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

La phase 4.1 harmonise le nom visible et les titres d’onglet avec LandelaFinance. Les règles d’accès et les routes restent inchangées.

## 1. Intention et limite fonctionnelle

Créer l’accès initial unique et faire noter le code de récupération. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | Sans shell; carte 480 px max, titre, nom, mot de passe et confirmation, aide 10 caractères min; après confirmation du serveur, une carte de 480 px est dédiée au code de récupération. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : carte 480 px centrée; mobile : carte de la largeur disponible avec des marges de 16 px. La page défile lorsque le clavier réduit la zone visible. |
| Action dominante | Créer l’accès; puis Continuer après confirmation du code |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Champs Nom d'utilisateur, mot de passe nouveau, confirmation, min 10 caractères issu du formulaire.js; validation concordance. Ne pas ajouter e-mail ou parcours marketing absent.
2. Après succès, retirer le formulaire et afficher le code fourni par le serveur. La garde de session conserve cette étape avant l’ouverture de l’application.
3. Code lisible et sélectionnable, non tronqué, avertir qu'il ne sera plus affiché et qu'il permet de retrouver l'accès. Case « J’ai noté ce code », CTA inactif avant coche.
4. Le focus passe au titre du code de récupération. Le code n’est pas conservé après la confirmation et aucun stockage local ne le mémorise. Pendant la création, la progression est annoncée et une nouvelle soumission est bloquée.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester première ouverture sans accès, mot de passe court/non concordant, création en cours/erreur.
- [ ] Test code unique, case non cochée empêche Continuer; focus correct.
- [ ] Rechargement/retour ne doit pas prétendre générer un nouveau code ni afficher un code précédemment secret.
- [ ] Pas d'accès au shell avant session et fin du parcours selon GardeSession.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.
