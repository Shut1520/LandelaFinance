# LandelaFinance — Audit du Design System · Phase 3.13

Branche `design/landela-ui`, révision `391fc81`. Les chemins du code sont relatifs à `Web/code/frontend`.

**Suivi de la phase 3.14 — Les trois contrastes sont corrigés.** Les résultats de l’audit initial sont conservés ci-dessous pour comparaison.

| Texte après correction | Clair | Sombre |
| --- | ---: | ---: |
| Chargement des budgets | 5,83:1 | 8,43:1 |
| Pourcentage consommé | 5,83:1 | 8,43:1 |
| Erreur de clôture | 12,24:1 | 11,98:1 |

Mesures effectuées avec les CSS compilées dans Chromium sur les mêmes fragments, en remplaçant le bandeau de clôture par le texte de `.lf-alerte[data-ton="danger"] > div`. Les exemples Budget clair et Budget sombre de `Carte.stories.jsx` contrôlent le seuil de 4,5:1 pour ces trois textes et le chargement dans la carte. Le test de la page Budgets simule un refus de clôture et vérifie la présence d’une seule alerte. Les autres écrans restent à vérifier au cours de leur migration.

## Résultats

| Contrôle | Résultat | Portée |
| --- | --- | --- |
| Tests Storybook | 71 sur 71 réussis | 59 exemples de composants et 12 exemples de fondations ou de présentation |
| Accessibilité automatisée | 71 exemples vérifiés, aucune violation signalée | Thème courant du catalogue |
| Largeur de page | 568 mesures, aucun débordement horizontal | 71 exemples × 2 thèmes × 4 largeurs |
| Thèmes | 16 variables sémantiques identiques par leur nom | Comparaison de light.css et dark.css |
| Références CSS | 69 noms distincts référencés, tous définis | Recherche statique des références var(--lf-…) dans les CSS de src |

## Priorité 1 — Lisibilité dans les écrans métier

Dans `src/styles/base.css`, le corps de page conserve le fond fixe `--papier`. Le texte de chargement change de couleur avec le thème. Dans une carte, le problème inverse se produit lorsque le fond passe au sombre et que le texte conserve sa couleur claire d’origine.

| Cas reproduit sur Budgets | Contraste clair | Couleurs en sombre, texte sur fond | Contraste sombre |
| --- | ---: | --- | ---: |
| Chargement des budgets | 5,49:1 | #BABABA sur #F1F3F6 | 1,75:1 |
| Pourcentage consommé dans une carte | 5,93:1 | #5B6170 sur #211F22 | 2,64:1 |
| Erreur de clôture dans une carte | 5,20:1 | #C0392B sur #211F22 | 3,01:1 |

Ces trois textes courants sont sous le seuil de 4,5:1 en sombre. Les mesures proviennent de fragments HTML représentatifs dans Chromium avec les CSS compilées de l’application. Les données métier et les services réseau ne sont pas intervenus.

1. Dans `src/components/EtatRequete.css`, associer la couleur du chargement à un fond compatible. Vérifier le chargement directement sur la page et celui du suivi dans une carte.
2. Dans `src/pages/budgets/PageBudgets.jsx`, vérifier les lignes 61, 200 et 215. Donner aux légendes des cartes une couleur secondaire adaptée au fond et utiliser l’alerte de danger pour les erreurs de clôture. Conserver une seule annonce accessible par erreur.
3. Ajouter une vérification d’intégration avec `base.css` et les styles de page, en clair et en sombre. Le catalogue utilise `.storybook/catalogue.css` et ne reproduit pas cette combinaison par défaut.

**Critère de clôture** — Les trois cas atteignent au moins 4,5:1 dans chaque thème et les contrôles du catalogue restent verts.

## Priorité 2 — Migration progressive

- Les 17 feuilles de style de pages utilisent encore au moins une ancienne variable parmi `--papier`, `--feuille`, `--graphite`, `--encre-bleue` et `--trait-pale`. Migrer les fonds et les textes ensemble, écran par écran.
- Dans les fichiers JSX des pages hors tests, 60 occurrences de `className="bandeau-erreur"` subsistent dans 29 fichiers. Examiner chaque usage avant de le remplacer, en particulier les erreurs de formulaire déjà annoncées.
- Les deux logos de `src/layouts/MiseEnPage.jsx` affichent encore FinTrack. Traiter leur remplacement et le style de navigation active en phase 4.

## Reproduire les contrôles

Depuis `Web/code/frontend`, lancer `npx storybook tools test run`. Pour les dimensions, compiler avec `npm run build-storybook` et parcourir les entrées de type `story` de `storybook-static/index.json` dans Chromium. Après le premier rendu et le chargement des polices, appliquer successivement `data-theme="light"` et `data-theme="dark"` à la racine. Comparer `document.documentElement.scrollWidth` à `innerWidth` à 320, 390, 768 et 1 280 px, hauteur 800 px.

Pour les contrastes, charger les CSS de `dist/assets` après `npm run build`. Sous `#root`, mesurer le texte de `.lf-chargement span`, puis `.lf-carte .budgets__suivi .legende` et `.lf-carte .budgets__actions .bandeau-erreur`. Comparer la luminance du texte à celle du premier fond opaque dans les styles calculés.

Les contrôles de largeur concernent le document. Ils ne détectent pas tous les textes tronqués, les superpositions ou les problèmes de défilement interne. Les résultats ne couvrent pas une revue manuelle au lecteur d’écran, les pages authentifiées complètes ni les autres moteurs de navigateur.
