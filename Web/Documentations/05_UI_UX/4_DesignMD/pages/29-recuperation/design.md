# Récupération de l’accès — spécification design

**Version** 1.2 · **Statut** Implémentée. Le périmètre vérifié figure dans la [recette globale](../../recette-globale.md).
**Route / état :** État de GardeSession après Mot de passe oublié
**Sources :** [page](../../../../../code/frontend/src/pages/acces/PageRecuperation.jsx), [vue](../../../../../code/frontend/src/pages/acces/RecuperationAcces.jsx) et [garde de session](../../../../../code/frontend/src/pages/acces/GardeSession.jsx).
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

La phase 4.1 harmonise le nom visible et les titres d’onglet avec LandelaFinance. Les règles d’accès et les routes restent inchangées.

## 1. Intention et limite fonctionnelle

Réinitialiser le mot de passe avec le code de récupération et gérer le nouveau code. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | Sans shell; carte 480 px max, titre, code, nouveau mot de passe, confirmation, CTA, Retour connexion; après succès, carte dédiée au nouveau code avec confirmation obligatoire. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Carte centrée de 480 px maximum sur tablette. Sur téléphone, les champs et le code occupent la largeur utile. La page défile si la hauteur disponible diminue. |
| Action dominante | Changer le mot de passe |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Code de récupération autoComplete off/spellCheck false, nouveau mot de passe 10 caractères min, confirmation; pas de question secrète/OTP/email non prévu.
2. Le parcours reste dans la garde de session. Le focus passe au titre de la récupération puis au titre de la connexion au retour. Pendant l’envoi, la progression est annoncée, le retour est désactivé et toute autre soumission est bloquée.
3. Après succès, afficher le nouveau code fourni par le serveur, avec le composant partagé et le focus sur son titre. Le retour à la connexion nécessite la case « J’ai noté ce code ». Le code reste en mémoire le temps de cette étape, puis est retiré.
4. Un code refusé reçoit un message générique associé à son champ. Le serveur reste responsable de la vérification du code et du délai après plusieurs échecs.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester code invalide, mismatch, demande en cours, erreur réseau.
- [ ] Retour réaffiche connexion sans le mot de passe précédent.
- [ ] Code nouveau accessible, seulement si réponse valide, étape obligatoire de notation.
- [ ] Aucune donnée métier révélée avant session authentifiée.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.
