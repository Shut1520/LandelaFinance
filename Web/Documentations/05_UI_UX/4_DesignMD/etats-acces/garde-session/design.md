# État partagé — Vérification de session
[Garde de session](../../../../../code/frontend/src/pages/acces/GardeSession.jsx) · [Écran de vérification](../../../../../code/frontend/src/pages/acces/VerificationSession.jsx) · [Recette globale](../../recette-globale.md). État partagé de l’accès.
La phase 4.1 harmonise le nom visible et les titres d’onglet avec LandelaFinance. Les règles d’accès et les routes restent inchangées.

## Composition
Pas de shell ni solde pendant vérification. Carte LandelaFinance de 440 px maximum sur le fond commun. Le message « Vérification en cours… » est annoncé comme statut. En cas de premier échec, le focus passe au titre de l’erreur et « Réessayer » relance la requête. Pas de progression fictive ou CTA de création/connexion avant résolution. Mobile marges 16, padding 24, texte 14/22.
## Transitions
Garde existante décide : accès inexistant → premier lancement, session expirée → connexion, récupération volontaire → récupération, session valide → Routage, erreur requête → Réessayer. Conserver notation du code. Thème sans contournement de session.
## Recette
- [x] Attente visible sans affichage des données métier dans le parcours testé.
- [x] Erreur et relance au clavier vérifiées dans Chromium, en clair et en sombre.
- [x] Les transitions vers la connexion et l’application sont couvertes par la recette et les tests.
