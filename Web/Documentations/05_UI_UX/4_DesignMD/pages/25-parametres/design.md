# Paramètres — spécification design

**Version :** 1.0 · **Statut :** Spécification cible du redesign, non encore maquettée ni validée écran par écran.
**Route / état :** /parametres
**Source :** [Web/code/frontend/src/pages/parametres/PageParametres.jsx](https://github.com/Shut1520/LandelaFinance/blob/71b2e124e9339e0371fdab2dbd85cd16ae699b36/Web/code/frontend/src/pages/parametres/PageParametres.jsx) au SHA 71b2e124e933.
**Références :** [socle](../../socle/design.md), [navigation](../../navigation/design.md), [Figma](https://www.figma.com/design/8qL022sd0Uos4rDlPMXHFq).

## 1. Intention et limite fonctionnelle

Configurer les préférences pertinentes sans altérer les données historiques et protéger l’accès. L'écran préserve le contrat existant : règles métier, API, calculs, motifs et historique. Les compositions sont des propositions de refonte, pas de nouvelles fonctions métier. Signaler tout écart code/règle.

## 2. Organisation visuelle

| Cadre | Composition à respecter |
| --- | --- |
| Desktop — 1440 px / 12 col | En-tête 12 col; préférence apparence proposée en tête, Préférences 12 col; notifications externes 6 col et mot de passe 6 col si place; liste de réglages en lignes label/aide/contrôle/enregistrer. |
| Tablette — 768 px / 8 col et mobile — 390 px / 4 col | Tablette : sections 8 col; mobile : libellé puis aide, contrôle et Enregistrer; apparence accessible dès le haut et switch aussi dans shell. |
| Action dominante | Enregistrer le réglage concerné (pas de sauvegarde globale fictive) |

**Mesures :** marges 32/24/16 px, gouttières 24/16/16 px dans l'espace contenu; gaps 24 px sections (16 mobile), padding panneau 24/16; h1 Geist 32/40, h2 24/32, h3 18/26, corps 14/22, légendes 12/18, Display 40/48 réservé au nombre dominant. Cible tactile ≥44 px, registre min 48 px, rayon contrôle 6, conteneur 8, modale 12. Auto-layout Figma, grille fluide React/CSS.

## 3. Informations, commandes et comportements spécifiques

1. Apparence : ajouter switch thème Clair/Sombre prévu par design, préférence persistée localement (proposition implementation), sans prise de décision sur backend non présent; ne pas confondre avec devise.
2. Préférences existantes : devise de référence, période défaut, inactivité 1–1440 min, tolérance doublon 0–30 jours, seuil alerte 1–100%, fréquence sauvegarde, seuil petite dépense; unités/aides selon définitions serveur; paramètres inconnus conservés lisibles.
3. Notifications externes : activation, canal et destination selon validation, dernières tentatives, retour succès/échec; pas de données inventées ni affichage de secret en clair.
4. Mot de passe actuel/nouveau/confirmation, minimum 10 caractères (contrat code actuel); erreurs ciblées, révélation seulement action explicite si ajoutée; ne pas sauvegarder le mot de passe localement.
5. Chaque réglage possède son bouton, désactivé si inchangé, pending indépendant; lien Centre d'alertes. Modifier devise référence ne change pas opérations passées.

## 4. Thèmes, états et accessibilité

- Clair/sombre : background.canvas/surface/subtle, text.primary/secondary; navigation text.on-navigation; accent.primary pour action dominante, Ink foreground. Pas de hex locaux.
- Chargement : skeleton structure ou indicateur local annoncé; si données périmées affichées, les qualifier. Vide ≠ zéro réel ≠ indisponible, action utile si prévue. Erreur près du champ/section, Réessayer si autorisé.
- Mutations : boutons non réentrants en cours, succès confirmé par réponse serveur, trace et motif selon règle, saisie conservée sur rejet. Opération irréversible : cible, conséquence, confirmation.
- Texte ≥4,5:1, éléments fonctionnels ≥3:1, focus visible, état actif/danger/estimation avec libellé; label, aria-describedby et aria-invalid si requis, heading sémantique. Navigation clavier et test lecteur d'écran.

## 5. Cas de recette propres à cette vue

- [ ] Tester changement thème/rechargement/retour, sans effet sur données métier.
- [ ] Tester bornes numériques et champ de notifications requis, API en panne.
- [ ] Tester mot de passe non concordant et réussite sans réafficher mot de passe.
- [ ] Les autres réglages ne disparaissent pas en erreur locale.

## 6. Définition de terminé

- [ ] Frames 1440, 768, 390 px clair/sombre; contrôle 320 px/zoom 200 %, sans chevauchement ou coupure; données longues.
- [ ] États et parcours représentés sans chiffre fictif en production; comparer rendu au Design System et capturer les thèmes.
- [ ] Contrôles réutilisables, variables sémantiques; pas de changement silencieux des routes, API, validations ou calculs.
- [ ] Cas de recette de cette vue et critères communs du socle vérifiés.
- [ ] Tests existants conservés et enrichis, données de test anonymes.
