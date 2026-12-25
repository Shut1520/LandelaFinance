# Connexion — spécification design

**Version :** 1.0 · **Statut :** Spécification cible du redesign, non encore maquettée ni validée écran par écran.
**Route / état :** État de GardeSession (pas de route dédiée)
**Source :** [Web/code/frontend/src/pages/acces/PageConnexion.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/acces/PageConnexion.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

La phase 4.1 harmonise le nom visible et les titres d’onglet avec LandelaFinance. Les règles d’accès et les routes restent inchangées.

## 1. Intention et limite fonctionnelle

Permettre l'accès existant avec un formulaire court et sécurisant. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | Sans shell ni données financières; fond canvas, carte surface centrée largeur max 440 px, marge 32 px; titre et explication utile, formulaire, CTA, lien oubli. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : carte 440 px max; mobile : carte largeur disponible avec marges 16 px et padding 24 px, formulaire accessible même avec clavier. |
| Action dominante | Se connecter |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Nom utilisateur autoComplete username; mot de passe type password autoComplete current-password; les deux requis. Utiliser marque LandelaFinance (migration du libellé FinTrack existant).
2. Message connexion en cours près du CTA, empêcher double clic, erreur d'identifiants générique selon service, pas de divulgation d'existence de compte.
3. Lien Mot de passe oublié affiche état récupération via GardeSession, pas création arbitraire de route URL. Ne pas ajouter OAuth, inscription multi-utilisateur ou illustration marketing.
4. Switch thème disponible dans zone stable commune des écrans accès (proposition, peut recevoir préférence locale); respect des deux palettes.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester utilisateur/mot de passe vides, mauvais mot de passe, session valide et chargement.
- [ ] Labels visibles et association input; clavier Enter envoie une seule fois.
- [ ] Pas de persistance locale du mot de passe ni affichage des données avant session.
- [ ] Lien oublié et retour accessibles.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.
