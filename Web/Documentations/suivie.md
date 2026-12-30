# Suivi du projet FinTrack

Dernière mise à jour : 8 décembre 2026

## Structure du dépôt

```
FinTrack/
├── README.md
├── exe/                          (version exécutable, évolution future)
└── Web/
    ├── Documentations/
    │   ├── suivie.md
    │   ├── 01_Cahier_des_charges/
    │   ├── 02_Specifications/
    │   │   ├── 1_Exigences_fonctionnelles/
    │   │   ├── 2_Regles_metier/
    │   │   ├── 3_Cas_utilisation/
    │   │   └── 4_Criteres_acceptation/
    │   ├── 03_Conception/
    │   │   ├── 1_MCD/
    │   │   ├── 2_MLD/
    │   │   ├── 3_Dictionnaire des données/
    │   │   └── 4_Architectures/
    │   ├── 04_API/specification des APIs/
    │   └── 05_UI_UX/
    │       ├── 1_WireFrame/
    │       └── 2_Figma/
    │   └── 06_Planification/
    └── code/
        ├── frontend/
        └── backend/              (tests dans backend/tests)
```

## État d'avancement

Légende : ✅ fait · 🔎 fait, à valider · ⏳ à faire

| Élément | Dossier | Version de référence | État |
|---|---|---|---|
| Cahier des charges | 01_Cahier_des_charges | V2.4 (consolidée ; catégories par défaut alignées) | 🔎 |
| Exigences fonctionnelles et non fonctionnelles | 02_Specifications/1_Exigences_fonctionnelles | V2.4 (consolidée, 150 exigences fonctionnelles) | 🔎 |
| Règles métier | 02_Specifications/2_Regles_metier | V1.3 consolidée (V1.1 + décisions complémentaires §12, dont §12.5 à §12.13) | ✅ |
| Cas d'utilisation + diagrammes Mermaid | 02_Specifications/3_Cas_utilisation | V1.2 (66 cas, 12 modules) | 🔎 |
| Critères d'acceptation | 02_Specifications/4_Criteres_acceptation | V1.1 (92 scénarios, 150 EF couvertes) | 🔎 |
| MCD | 03_Conception/1_MCD | V1.2 (38 entités, 52 associations, 20 contraintes) | 🔎 |
| MLD | 03_Conception/2_MLD | V1.2 (SQLite : 38 tables, 58 triggers, 6 vues ; 15 catégories par défaut ; 22 tests réussis) | 🔎 |
| Dictionnaire des données | 03_Conception/3_Dictionnaire des données | V1.1 (38 tables, 238 colonnes, + CSV) | 🔎 |
| Architecture détaillée | 03_Conception/4_Architectures | V1.1 (19 décisions AR-01 à AR-19, 5 schémas, codes d'erreur alignés sur l'API) | 🔎 |
| Spécification des API | 04_API/specification des APIs | V1.2 (107 points d'entrée, 66 cas et 150 EF couverts, + openapi.yaml aligné OPE-02/05/07/09/10/11/12) | 🔎 |
| Wireframes (dessinés dans Figma, responsive) | 05_UI_UX/1_WireFrame | Lot 1 partiel : 12 écrans en version ordinateur et téléphone ; restent la gestion des catégories, les paramètres et la réaffectation des sources ; lien dans lien_figma.md | 🔎 |
| Maquettes Figma (direction « cahier de comptes », ordinateur + téléphone) | 05_UI_UX/2_Figma | Lot 1 : fondations visuelles + 12 écrans ; restent à dessiner/valider la gestion des catégories, les paramètres et la réaffectation des sources ; lien dans lien_figma.md | 🔎 |
| Planification (répartition par module et par lot) | 06_Planification | V1.0 (12 modules, 5 lots, 71 paquets de travail) | 🔎 |
| Frontend (React + Vite) | code/frontend | Lot 1 complet : comptes, catégories, saisie avec sources, historique/réaffectation et tableau de bord ; tests, lint et build réussis | ✅ |
| Backend (FastAPI + SQLite) | code/backend | Lots 1 et 2 : comptes/devises, saisie, réaffectation, tableau de bord, épargne, dettes/créances, budgets, alertes/paramètres et analyse des dépenses ANA-01 ; lot 3 : saisie avancée complète (OPE-02 paiement initial, OPE-05 à OPE-12) ; suite complète réussie (262 tests) | ✅ |
| Frontend (React + Vite) | code/frontend | Lots 1 et 2 : comptes, catégories, saisie avec sources, historique/réaffectation, tableau de bord, épargne, dettes/créances, budgets, alertes/paramètres et analyses responsive ; lot 3 : paiements multi-devises et remboursements dans le détail, paiement initial partiel et confirmation de doublon à la saisie, qualification complète, doublons avec report de champs ; 119 tests, lint et build validés | ✅ |
| Version exécutable | exe | — | ⏳ (hors première version) |

## Découpage en lots

| Lot | Contenu |
|---|---|
| 1 | Noyau : comptes, devises USD/CDF et taux historisé, revenus, dépenses avec sources de financement, transferts, catégories, qualification, annulation et historique, soldes, filtres, dashboard de base |
| 2 | Épargne (compte réel), dettes et créances, budgets, alertes budgétaires |
| 3 | Remboursements de dépenses, prévisions et récurrences, doublons, « À qualifier », analyses, rapports |
| 4 | Sauvegarde et restauration, export CSV, authentification (facultative) |
| 5 | Évolutions : export Excel/PDF, alertes avancées, notifications externes, exécutable |

## Historique des documents

| Date | Document | Changement |
|---|---|---|
| 26 août 2026 | Cahier des charges, exigences | Première rédaction |
| 28 août 2026 | Règles métier V1.0, cahier des charges V2.0 | Règles métier formalisées, annexe A au cahier |
| 29 août 2026 | Exigences V2.0 | Mise à jour selon les règles métier |
| 15 octobre 2026 | Règles métier V1.1, exigences V2.1 | Consolidation jusqu'au point 100 |
| 18 octobre 2026 | Cahier des charges V2.1, exigences V2.2 | Réécriture consolidée, lots, liens vers les règles métier |
| 18 octobre 2026 | Cas d'utilisation V1.0 + cas_utilisation.md | 61 cas, 13 diagrammes Mermaid, 19 fiches, couverture des 136 exigences fonctionnelles |
| 18 octobre 2026 | Règles métier V1.2, exigences V2.3, cahier des charges V2.2, cas d'utilisation V1.1 | Taux de change fixé par l'utilisateur et historisé dès l'initialisation, authentification (EF-AU), excédents de remboursement, doublons ; 64 cas, 22 fiches, 147 exigences couvertes |
| 18 octobre 2026 | Critères d'acceptation V1.0 ; règles métier V1.2 §12.5 ; exigences EF-TR-035 ; cas d'utilisation V1.1 | 88 scénarios Étant donné / Quand / Alors, 8 critères transversaux ; décision P-04 appliquée |
| 18 octobre 2026 | Règles métier V1.2 §12.6 à §12.8, exigences EF-TR-039, critères V1.0 | Refus faute de fonds historisé, dépense non planifiée, sauvegarde de sécurité avant restauration |
| 18 octobre 2026 | MCD V1.0 + mcd.md + diagrammes | Modèle conceptuel : opérations non destructives, mouvements de compte, spécialisations, sources de financement, journal d'historique |
| 18 octobre 2026 | MLD V1.0 + schema.sql + tests_schema.py ; MCD V1.1 | Schéma SQLite exécutable et testé ; montants en entiers (unité mineure), taux ×10 000, règle d'arrondi ; six écarts MCD→MLD reportés dans le MCD V1.1 |
| 18 octobre 2026 | Décisions V-01 à V-07 : exigences V2.4 (EF-CO-006, EF-SV-007), règles métier V1.3 §12.9 et §12.10, cas d'utilisation V1.2, critères V1.1 (CO-06, SV-05), MCD V1.2 (COMPTE_DEVISE), MLD V1.1 | Compte multi-devises (USD et CDF dans un même compte), récurrences à la demande, export et réinscription des sauvegardes, PARAMETRE en clé et valeur |
| 18 octobre 2026 | Décisions P-02, P-03, P-06, P-11 et M-01 à M-10 : cahier des charges V2.3, règles métier V1.3 (§12.1, §12.11 à §12.13), exigences V2.4, cas d'utilisation V1.2, critères V1.1 (FX-07), MLD V1.1 | Motif obligatoire à la modification du taux (contrainte en base), taux des indicateurs, dette sans entrée d'argent, principal d'une dette hors dépenses, annulation avec confirmation |
| 18 octobre 2026 | Dictionnaire des données V1.0 + dictionnaire_donnees.csv | 238 colonnes décrites (type, obligation, clé, valeurs, stocké ou affiché), conventions de représentation, valeurs calculées, tables protégées, données initiales |
| 18 octobre 2026 | Architecture détaillée V1.0 | Monolithe modulaire local, couches routes/services/repositories, argent en entiers et texte aux frontières, sessions par cookie, Argon2id, flux dépense/annulation/restauration, codes d'erreur, sécurité, tests, exécutable et PostgreSQL |
| 19 octobre 2026 | Spécification de l'API V1.0 + openapi.yaml | 107 points d'entrée sous /api/v1, montants en texte, aucun DELETE, 4 codes d'erreur ajoutés, matrice de couverture des 66 cas d'utilisation |
| 19 octobre 2026 | Wireframes lot 1 (Figma) | Connexion, création d'accès, tableau de bord, comptes, taux de change, saisie dépense/revenu/transfert, historique, détail et confirmation d'annulation ; chaque écran relié aux cas d'utilisation et aux points d'entrée de l'API |
| 19 octobre 2026 | Maquettes Figma lot 1 (page « Maquettes lot 1 ») | Direction visuelle « cahier de comptes » (papier, bleu d'encre, trait rouge, surligneur jaune ; Literata + Schibsted Grotesk) appliquée aux 12 écrans du lot 1, en version ordinateur (1280) et téléphone (390) ; trait rouge décalé pour ne plus toucher le texte |
| 19 octobre 2026 | Planification V1.0 (06_Planification) | Répartition des 66 cas d'utilisation par module et par lot (25, 17, 13, 9, 2), socle commun, ordre de réalisation, 71 paquets de travail en CSV |
| 5 décembre 2026 | Registre des incohérences (incoherences.md) ; cahier des charges V2.4, MLD V1.2, dictionnaire V1.1, architecture V1.1, spécification de l'API V1.1 | INC-01 : 15 catégories par défaut (11 de dépense, 4 de revenu) ; INC-09 : SECURITE_ECHEC garde le sens de l'architecture (500), le refus d'origine devient REQUETE_REFUSEE (403) ; INC-10 : codes d'erreur de l'architecture alignés sur l'API ; INC-11 : références et noms de fichiers corrigés. Maquettes non modifiées : INC-02 à INC-08 et INC-12 restent à corriger |
| 6 décembre 2026 | Finitions du lot 1 : sources de financement CPT-10, réaffectation des paiements, migrations SQLite 002/003, traitement des conversions indisponibles du tableau de bord, workflow CI | Le code fonctionnel du lot 1 est couvert ; suite backend complète, 103 tests frontend, lint et build réussis. Les maquettes Figma des catégories, paramètres et réaffectation restent à dessiner/valider |
| 8 décembre 2026 | Lot 2 livré : épargne, dettes/créances, budgets, alertes/paramètres et analyse des dépenses (ANA-01) ; registre des incohérences complété (INC-18 à INC-22) | Backend et frontend implémentés pour les cinq modules du lot 2 ; suite backend complète, 110 tests frontend, lint et build réussis. Les maquettes Figma des dix écrans du lot 2 restent à dessiner/valider |
| 10 décembre 2026 | Lot 3 commencé : Saisie avancée (L3-TR), sous-ensemble non bloqué — OPE-06, OPE-08/OPE-09, OPE-11/OPE-12 ; registre complété (INC-23 à INC-25) | 247 tests backend et 116 tests frontend réussis, lint et build validés. Restent à arbitrer : OPE-05, OPE-07, OPE-10 et le report de champs d’OPE-12. Maquettes Figma abandonnées : développement direct à partir du contrat |
| 11 décembre 2026 | Saisie avancée (L3-TR) terminée : contrat `openapi.yaml` 1.2.0 aligné (D1–D7, commit `cbe68f2`) puis OPE-02 `paiement_initial`, OPE-05 multi-devises, OPE-07 (migration 004), OPE-10 six natures, OPE-12 report de champs implémentés ; INC-22 à INC-25 résolus, INC-26 ajouté | 262 tests backend et 119 tests frontend réussis, lint et build validés, OpenAPI YAML valide (89 chemins). Prochain module : Prévisions et récurrences (L3-PV) |
| 11 décembre 2026 | Prévisions et récurrences (L3-PV) terminée : contrat `openapi.yaml` 1.3.0 aligné (commit `df9069e`) puis PRV-01 à PRV-11 implémentés — occurrences matérialisées bornées (366 j / 500), règlements partiels multi-devises (`prevision_reglement`, migration 005), états EN_RETARD par le planificateur S-06 ; INC-27 à INC-31 consignés | 288 tests backend et 122 tests frontend réussis, lint et build validés, OpenAPI YAML valide (89 chemins). Prochain module : Analyses et rapports (L3-AN) |
| 11 décembre 2026 | Analyses et rapports (L3-AN) terminés : contrat `openapi.yaml` 1.4.0 aligné (commit `9a90c86`, décisions D-AN-1 à D-AN-6) puis ANA-02 (petites dépenses et répétitives, paramètre `seuil_petite_depense`, migration 006, schéma v6), ANA-03 (comparaison A/B, ventilation, dépassements récurrents), RAP-01 bilan mensuel et RAP-02 synthèse annuelle en chiffres nets identiques au tableau de bord ; ANA-01 enrichi de `pourcentage` ; INC-19/INC-20 résolus, INC-33 corrigé, INC-32 à INC-36 consignés (INC-21 différé) | 314 tests backend et 134 tests frontend réussis, lint et build validés, OpenAPI YAML valide (89 chemins). Prochain module : Sauvegarde, export et accès (lot 4) |
| 13 décembre 2026 | Sauvegarde, export et accès (L4-SA) terminés : contrat `openapi.yaml` 1.5.0 aligné (commit `8049d33`, décisions D-SV-1 à D-SV-6) puis SAV-01 à SAV-06 et EXP-01 implémentés — sauvegarde en ligne avec empreinte et idempotence, téléchargement vérifié, restauration atomique à sauvegarde de sécurité avec réinscription des fiches, automatique par le planificateur S-06, CSV tableur ; migration 007 (schéma v7) ; INC-37 à INC-39 consignés | 323 tests backend et 139 tests frontend réussis, lint et build validés, OpenAPI YAML valide (89 chemins). MVP des lots 1 à 4 complet ; lot 5 (PDF/Excel, notifications) hors MVP |
| 14 décembre 2026 | Lot 5 terminé : contrat `openapi.yaml` 1.6.0 aligné (commit `766ab24`, décisions D-L5-1 à D-L5-6) puis EXP-02 (export Excel/PDF MENSUEL/ANNUEL/TRANSACTIONS aux chiffres de l’écran, openpyxl + reportlab) et ALE-04/ALE-05 (notifications externes configurables, désactivées par défaut, journal append-only sans connecteur, migration 008, schéma v8) ; INC-40 et INC-41 consignés | 335 tests backend et 144 tests frontend réussis, lint et build validés, OpenAPI YAML valide (89 chemins). V1 complète : 66/66 cas d’utilisation |
| 15 décembre 2026 | M0 PostgreSQL (version web) : `FINTRACK_DATABASE_URL` (normalisation `postgresql+psycopg://`, refus des autres moteurs), driver `psycopg 3`, PostgreSQL local `docker compose`, `.env.example`, script `scripts/verifier_postgres.py` et tests de configuration ; INC-42 consigné (PostgreSQL uniquement, portage par modules) | 341 tests backend réussis (dont 6 nouveaux) ; `docker compose config` valide ; vérification de connexion en attente d’un moteur PostgreSQL local (Docker Desktop ou service Windows) |
| 17 décembre 2026 | M1 PostgreSQL (version web) : noyau `DatabasePostgres` (transactions, table `schema_version`, migrations `migrations_postgres`), tests unitaires et test d’intégration optionnel ; l’application reste sur SQLite jusqu’à M2 | 346 tests backend réussis, 2 tests d’intégration ignorés par défaut et réussis sur un PostgreSQL 18.4 temporaire ; prochain module : M2 (schéma PostgreSQL et basculement du moteur) |
| 30 décembre 2026 | M2 PostgreSQL (version web) : schéma initial v8, démarrage avec `FINTRACK_DATABASE_URL`, portage des requêtes et tests de parité SQLite/PostgreSQL | Parité du registre et du budget, concurrence sur le solde et migrations vérifiées sur une base jetable. Avant la bêta avec données réelles : isoler les testeurs et valider la sauvegarde et la restauration PostgreSQL. |

## Points ouverts

- Relire les lots attribués aux exigences (colonne « Lot » du cahier des charges V2.3).
- Fixer les seuils par défaut (petites dépenses, doublons, alertes) ; valeurs provisoires dans schema.sql.
- Valider les points AR-A à AR-G de la section 14 de l'architecture (cookie de session, synchronous=FULL, anti-doublon en mémoire, bibliothèques du frontend, recalcul des alertes, exécutable, restauration).
- Chiffrement du fichier SQLite : non chiffré dans le MVP, chiffrement du disque recommandé ; SQLCipher à étudier avec l'architecture ou à la migration vers PostgreSQL.
- Valider les points API-A, API-C, API-D et API-E de la section 10 de la spécification de l'API (chemins en français, import de sauvegarde, exports en flux, opération « À qualifier ») ; API-B est réglé.
- Registre des incohérences : corriger dans Figma INC-02 à INC-07 et INC-12, dessiner les écrans de INC-08 au moment des modules concernés.
- Maquettes lot 1 : à valider par l'utilisateur ; restent à dessiner (wireframe puis maquette) la réaffectation des sources, la gestion des catégories et les paramètres (devise de référence, période par défaut, inactivité, tolérance de doublon).
- Écrans des lots 2 à 5 : maquettes à dessiner (estimation : 10 au lot 2, 9 au lot 3, 4 au lot 4, 2 au lot 5). Les dix écrans du lot 2 sont déjà implémentés dans React mais pas encore dessinés ni validés dans Figma.
- Planification : valider les points de la section « Points à confirmer » de repartition_par_module.md (authentification enfichable jusqu'au lot 4, schéma chargé en entier, tableau de bord progressif).

## Décisions validées (18 octobre 2026)

- Chaîne de spécification sans point ouvert : P-01 à P-11, règles §12.2, §12.3, §12.7, V-01 à V-07 et M-01 à M-10 tranchés.
- Authentification exigée (EF-AU) ; le taux USD/CDF est fixé par l'utilisateur, historisé, et son changement exige un motif.
- Compte multi-devises ; annulation irréversible avec confirmation ; arrondi demi supérieur ; contraintes différées à la migration vers PostgreSQL.
- L'API renvoie les montants déjà formatés en texte (par exemple `{ "montant": "12.50", "devise": "USD" }`) ; les entiers stockés ne sortent jamais de l'API. À reprendre dans la spécification de l'API et le dictionnaire des données (valeur stockée ou affichée pour chaque colonne).
- Interface : responsive (ordinateur et téléphone), conçue directement dans Figma.
