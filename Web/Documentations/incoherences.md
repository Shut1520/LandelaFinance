# FinTrack — Registre des incohérences

Ce registre liste les écarts relevés entre les documents de spécification, la conception (MLD, `schema.sql`) et les maquettes Figma du lot 1. Chaque écart doit être tranché puis corrigé à la source avant le développement de l'écran ou du module concerné.

- **Date de l'analyse :** 05/12/2026
- **Sources comparées :**
  - Cahier des charges V2.3
  - MLD V1.1 et `03_Conception/2_MLD/schema.sql`
  - Fichier Figma « FinTrack — Wireframes lot 1 », page « Maquettes lot 1 » (fondations `14:3`, écrans `14:432` à `22:177`)

## Légende

| Gravité | Sens |
|---|---|
| **Haute** | Contradiction sur une donnée ou une règle : le code ne peut pas suivre les deux sources à la fois. |
| **Moyenne** | Écart avec la charte visuelle ou un comportement visible par l'utilisateur. |
| **Basse** | Défaut de mise en page sans effet sur le fonctionnement. |

| Statut | Sens |
|---|---|
| Ouvert | Relevé, pas encore tranché. |
| Décidé | La source qui fait foi est choisie ; la correction reste à faire. |
| Corrigé | Toutes les sources sont alignées. |

## Synthèse

| N° | Domaine | Écart | Gravité | Statut |
|---|---|---|---|---|
| INC-01 | Données | Catégories par défaut : 11 dans le cahier des charges, 8 + 4 dans le MLD | Haute | Corrigé |
| INC-02 | Maquettes / Données | Catégories des maquettes absentes du MLD | Moyenne | Décidé |
| INC-03 | Maquettes / Charte | Montants des revenus colorés en bleu dans l'Historique | Moyenne | Décidé |
| INC-04 | Maquettes / Format | Pas d'espace des milliers dans l'Historique | Moyenne | Décidé |
| INC-05 | Maquettes / Navigation | Entrée active encadrée au lieu d'être surlignée | Basse | Décidé |
| INC-06 | Maquettes / Navigation | « Se déconnecter » mal placé dans l'écran Détail | Basse | Décidé |
| INC-07 | Maquettes / Connexion | Lien de récupération tronqué | Moyenne | Décidé |
| INC-08 | Maquettes / Couverture | Trois écrans du lot 1 non dessinés | Moyenne | Décidé |
| INC-09 | API / Architecture | Le code SECURITE_ECHEC a deux sens | Haute | Corrigé |
| INC-10 | API / Architecture | Codes d’erreur de l’API absents de l’architecture | Moyenne | Corrigé |
| INC-11 | Documents | Références périmées, fichier openapi mal nommé, nom de page Figma | Basse | Corrigé |
| INC-12 | Maquettes / Charte | Fond blanc de l’écran Connexion sur téléphone | Basse | Ouvert |
| INC-13 | Documents | Références de version encore périmées après les mises à jour du 05/12 | Basse | Ouvert |
| INC-14 | API / Comptes | Solde initial : mouvement d’ouverture ou valeur stockée | Moyenne | Résolu dans le code |
| INC-15 | API / Base | Origine du taux : `PONCTUEL` (API) ou `SAISI` (base) | Basse | Ouvert (contourné dans le code) |
| INC-16 | API / Comptes | CPT-09 : format des lignes du relevé non défini | Moyenne | Résolu dans le code |
| INC-17 | API / Comptes | `DEVISE_NON_TENUE` listé sur CPT-05 mais pas sur CPT-09 | Basse | Ouvert |
| INC-18 | API / Analyses | Aucun champ dédié pour nommer un groupe NATURE ou COMPTE | Moyenne | Résolu dans le code |
| INC-19 | API / Analyses | Pourcentage exigé par EF-AN-001 absent du schéma `LigneAnalyse` | Moyenne | Résolu dans le contrat 1.4.0 (champs `groupe`/`libelle`/`pourcentage`, ANA-01 et rapports) |
| INC-20 | API / Analyses | EF-AN-003 « plus forte hausse » sur ANA-01, qui ne compare qu’une période | Basse | Résolu dans le contrat 1.4.0 (ANA-03 `plus_forte_hausse`, l’interface ne la calcule plus) |
| INC-21 | Règles / Indicateurs | §12.11 : totaux de période au taux de chaque opération, alors que les services utilisent le taux courant | Moyenne | Ouvert (contourné pour rester cohérent avec les indicateurs existants) |
| INC-22 | Base / Analyses | `v_depense_nette` soustrait un remboursement sans convertir s’il est dans une autre devise | Moyenne | Résolu (contrat 1.2.0 + migration 004, `montant_applique`) |
| INC-23 | API / Saisie avancée | `A_QUALIFIER` dans le contrat contre `INCONNU` en base, et sens absent du schéma `Operation` | Moyenne | Résolu dans le code et le contrat (`OperationAQualifier`) |
| INC-24 | API / Saisie avancée | OPE-11 ne définit ni critères de détection ni tolérance | Moyenne | Résolu dans le contrat 1.2.0 (critères §12.3 + `description_similaire`) |
| INC-25 | API / Saisie avancée | OPE-12 n’accepte pas le report de champs complémentaires exigé par EF-TR-038 | Moyenne | Résolu dans le contrat 1.2.0 (`champs_a_reporter` implémenté) |
| INC-26 | API / Saisie avancée | Modèle de règlement d’une dépense non défini (paiement initial, devise de contrôle, mouvements) | Moyenne | Résolu dans le contrat 1.2.0 + code (D1, D2) |
| INC-27 | API / Prévisions | PRV-10 calcule des occurrences sans `id`, mais PRV-09 exige une prévision identifiée ; D-15 interdit de stocker les occurrences futures | Moyenne | Résolu dans le contrat 1.3.0 (matérialisation bornée par PRV-10, migration 005) |
| INC-28 | API / Prévisions | Paiements partiels et devises d’une prévision non modélisés (montant restant, conversion, dépassement) | Moyenne | Résolu dans le contrat 1.3.0 + code (`prevision_reglement`, migration 005) |
| INC-29 | Règles / Prévisions | Fréquences quotidienne et personnalisée des règles V1.3 §6 absentes du MCD, du dictionnaire et du schéma | Basse | Différé (trois fréquences retenues) |
| INC-30 | API / Prévisions | EF-PV-003 : une dépense répartie entre plusieurs prévisions, alors que `depense.prevision_id` est unique | Moyenne | Différé (modèle `prevision_reglement` prêt pour l’évolution) |
| INC-31 | Règles / Prévisions | « Jours non ouvrés » non définis (jours fériés ?) pour la règle de calendrier EF-PV-009 | Basse | Décidé (samedi/dimanche, paramètre `jours_non_ouvres`) |
| INC-32 | API / Analyses et rapports | Schéma générique `Analyse` insuffisant pour ANA-02/ANA-03/RAP-01/RAP-02 (habitudes, ventilation, budgets de rapport, taux d’épargne) | Moyenne | Résolu dans le contrat 1.4.0 (schémas dédiés, réponses ANA-02/03 et RAP-01/02 remplacées) |
| INC-33 | Base / Indicateurs | Tableau de bord (`depenses_nettes`, répartition, évolution) et suivi budgétaire en brut, alors qu’ANA-01 est en net | Moyenne | Corrigé en L3-AN (net partout, test croisé CA-RA-01) |
| INC-34 | Règles / Analyses | « Petite dépense », « cumul significatif » et « dépense répétitive » non définis par EF-AN-004/005 | Moyenne | Décidé en L3-AN (D-AN-2/D-AN-3, règles écrites dans le contrat 1.4.0) |
| INC-35 | API / Budgets | La consommation budgétaire ne compte que les dépenses dans la devise du budget | Basse | Différé (limite consignée, comportements BUD-06 et rapports alignés) |
| INC-36 | Règles / Analyses | « Dépenses prévisionnelles » (EF-AN-009) : montant prévu ou restant à payer, et partition ou sous-ensembles | Moyenne | Décidé en L3-AN (D-AN-4 : restant à payer ; non planifiées incluses dans les réelles, CA-AN-03) |
| INC-37 | Base / Sauvegardes | `taille_octets` exigé par le schéma `Sauvegarde` mais absent de la table `sauvegarde` | Basse | Résolu en L4-SA (migration 007, contrat 1.5.0) |
| INC-38 | API / Sauvegardes | SAV-04 sans schéma de réponse typé, SAV-05 sans 404 pour un identifiant inconnu, `statut` d’EXP-01 sans énumération | Basse | Résolu dans le contrat 1.5.0 |
| INC-39 | Règles / Sauvegardes | Restauration : session courante et fiches absentes du cliché restauré (la fiche d’une sauvegarde est postérieure au fichier sauvegardé) | Moyenne | Décidé en L4-SA (D-SV-3 : réinscription des fiches cible+sécurité, session possiblement expirée après restauration, reconnexion) |
| INC-40 | API / Exports | EXP-02 limité à `mois`/`annee` : aucun filtre pour `rapport=TRANSACTIONS`, alors qu’EXP-01 en expose | Basse | Résolu dans le contrat 1.6.0 (filtres EXP-01 ajoutés à EXP-02, utilisés pour TRANSACTIONS) |
| INC-41 | Règles / Alertes | ALE-04/ALE-05 non typés et envoi externe impossible dans l’installation locale (aucun connecteur) | Moyenne | Décidé en L5-AL (D-L5-4/5 : schémas typés contrat 1.6.0, configuration persistée, journal NON_ENVOYEE sans connecteur ; migration 008) |
| INC-42 | Architecture / Base | Version web conçue sur SQLite local (fichier, `PRAGMA`, sauvegarde par copie) alors qu’elle doit être accessible sur Internet et depuis mobile | Haute | Décidé en M0 : PostgreSQL uniquement pour la version web ; SQLite réservé à la future version exécutable locale ; portage planifié par modules M0 à M14 |

## Détail

### INC-01 — Catégories par défaut : le cahier des charges et le MLD divergent

- **Sources :**
  - Cahier des charges V2.3, § 6.5 « Catégories et qualification »
  - `schema.sql`, lignes 730 à 733 (`INSERT INTO categorie`)
- **Constat :** le cahier des charges propose une seule liste de **11 catégories**, sans distinguer revenus et dépenses : Alimentation ; Transport ; Communication/Internet ; Logement/charges ; Études ; Technologie ; Vêtements ; Loisirs ; Dons/aide familiale ; Santé ; Autres. Le MLD en crée **12**, réparties par sens :
  - DÉPENSE (8) : Alimentation, Transport, Logement, Santé, Éducation, Communication, Loisirs, Autres dépenses ;
  - REVENU (4) : Salaire, Activité indépendante, Cadeau ou don, Autres revenus.
- **Écarts précis :**
  - Technologie, Vêtements et Dons/aide familiale n'existent pas dans le MLD.
  - « Études » devient « Éducation » ; « Communication/Internet » devient « Communication » ; « Logement/charges » devient « Logement ».
  - Les 4 catégories de revenu n'apparaissent pas dans le cahier des charges.
- **Impact :** cette liste est chargée en base au premier lancement et apparaît dans la saisie, les filtres et le tableau de bord.
- **Proposition :** garder la structure du MLD, qui sépare les catégories par sens comme l'exige la colonne `sens`. Décider s'il faut ajouter Technologie, Vêtements et Dons/aide familiale, puis aligner le § 6.5 du cahier des charges sur la liste retenue.
- **Décision (05/12/2026) :** structure du MLD conservée ; ajout de Technologie, Vêtements et Dons et aide familiale aux catégories de dépense ; noms du MLD retenus (Éducation, Communication, Logement). Liste finale : 11 catégories de dépense et 4 de revenu, soit 15.
- **Correction :** cahier des charges V2.4 (§ 6.5), `schema.sql`, `tests_schema.py` (15 catégories, 22 tests réussis), MLD V1.2, dictionnaire des données V1.1.
- **Statut :** Corrigé

### INC-02 — Les maquettes utilisent des catégories qui n'existent pas dans le MLD

- **Sources :** maquettes Tableau de bord, Historique et Détail ; `schema.sql`
- **Constat :**
  - La catégorie de revenu « Prime » utilisée dans les maquettes ne fait pas partie des catégories par défaut.
  - Une dépense « Internet » est rangée sous « Logement », alors que le MLD prévoit « Communication » pour ce type de dépense.
- **Impact :** les maquettes donnent un exemple qui ne correspond pas aux données réelles du premier lancement. Le développeur ou le testeur peut s'y tromper.
- **Proposition :** une fois INC-01 tranché, remplacer les exemples des maquettes par des catégories de la liste retenue (par exemple Internet → Communication).
- **Décision (05/12/2026) :** « Prime » devient « Salaire » ou « Autres revenus » ; « Internet » passe sous « Communication ». Maquettes non modifiées pour l’instant : correction reportée.
- **Statut :** Décidé

### INC-03 — Montants des revenus colorés en bleu dans l'Historique

- **Sources :** maquette Historique `21:2` ; fondations visuelles `14:3`
- **Constat :** les montants des revenus (`+1500,00`, `+200,00`) sont en encre bleue `#1F3F9E`. Les fondations posent pourtant deux règles :
  - les entrées et sorties d'argent ne sont pas colorées : on les distingue par le signe et la position ;
  - le bleu est réservé aux actions et aux liens.
- **Impact :** l'utilisateur risque de prendre ces montants pour des liens ; la charte n'est plus appliquée de la même façon partout.
- **Proposition :** afficher tous les montants en Graphite `#22262E`, avec leur signe.
- **Décision (05/12/2026) :** proposition retenue. Maquettes non modifiées pour l’instant : correction reportée.
- **Statut :** Décidé

### INC-04 — Pas d'espace des milliers dans l'Historique

- **Sources :** maquette Historique `21:2` ; autres maquettes (Tableau de bord, Comptes)
- **Constat :** l'Historique affiche `+1500,00`, alors que les autres écrans écrivent `1 500,00`, avec une espace comme séparateur des milliers.
- **Impact :** le format des montants varie d'un écran à l'autre. Le formatage côté interface doit suivre une seule règle.
- **Proposition :** appliquer partout le format français `1 500,00` (espace insécable avant les milliers, virgule décimale) et corriger la maquette.
- **Décision (05/12/2026) :** proposition retenue. Maquettes non modifiées pour l’instant : correction reportée.
- **Statut :** Décidé

### INC-05 — Entrée active de la navigation encadrée au lieu d'être surlignée

- **Sources :** maquettes Historique `21:2` et Détail `22:2` ; fondations `14:3`
- **Constat :** sur ces deux écrans, l'entrée active « Transactions » est encadrée. Sur les autres écrans, et selon les fondations, la page active est marquée au surligneur jaune `#F7DC5A`.
- **Proposition :** marquer l'entrée active au surligneur, comme sur les autres écrans.
- **Décision (05/12/2026) :** proposition retenue. Maquettes non modifiées pour l’instant : correction reportée.
- **Statut :** Décidé

### INC-06 — « Se déconnecter » mal placé dans l'écran Détail

- **Sources :** maquette Détail d'une opération `22:2`
- **Constat :** « Se déconnecter » est placé juste sous les entrées de navigation, alors qu'il est en bas de la barre latérale sur les autres écrans.
- **Proposition :** le replacer en bas de la barre latérale.
- **Décision (05/12/2026) :** proposition retenue. Maquettes non modifiées pour l’instant : correction reportée.
- **Statut :** Décidé

### INC-07 — Lien de récupération tronqué sur l'écran Connexion

- **Sources :** maquette Connexion `17:40`, versions ordinateur et téléphone
- **Constat :** le texte « Mot de passe oublié ? Utiliser le code de récupération » est coupé et n'est pas lisible en entier.
- **Impact :** ce lien est le seul accès à la récupération par code. S'il est illisible, l'utilisateur qui a perdu son mot de passe ne trouve pas comment récupérer son accès.
- **Proposition :** laisser le texte passer à la ligne, ou le raccourcir en « Utiliser le code de récupération ».
- **Décision (05/12/2026) :** proposition retenue (priorité des corrections de maquettes, car c’est le seul accès à la récupération). Maquettes non modifiées pour l’instant : correction reportée.
- **Statut :** Décidé

### INC-08 — Trois écrans du lot 1 non dessinés

- **Sources :** périmètre du lot 1 (cahier des charges § lots, planification) ; page « Maquettes lot 1 »
- **Constat :** le lot 1 couvre ces fonctions, mais aucune maquette n'existe pour :
  1. la modification d'une opération, avec la réaffectation des sources de financement (le bouton « Réaffecter les sources » de l'écran Détail ne mène à aucun écran) ;
  2. la gestion des catégories (création, modification, désactivation) ;
  3. les paramètres (devise de référence, période par défaut, etc.).
- **Proposition :** dessiner ces trois écrans avant de développer les modules correspondants.
- **Décision (05/12/2026) :** les trois écrans seront dessinés au moment du développement des modules correspondants (modification d’une opération, puis catégories, puis paramètres).
- **Statut :** Décidé

### INC-09 — Le code SECURITE_ECHEC a deux sens (API et architecture)

- **Sources :** spécification de l’API V1.0 § 5 et `openapi.yaml` ; architecture V1.0 § 8.1
- **Constat :** l’API utilisait SECURITE_ECHEC (403) pour un refus d’en-tête Origin ou de session. L’architecture l’utilise (500) pour l’échec de la sauvegarde de sécurité avant une restauration. Le frontend, qui réagit au code, ne pouvait pas distinguer les deux cas. L’échec de la sauvegarde de sécurité n’était pas déclaré sur la restauration (SAV-05).
- **Décision :** SECURITE_ECHEC garde le sens de l’architecture (500). Le refus d’origine devient REQUETE_REFUSEE (403).
- **Correction :** spécification de l’API V1.1 (58 réponses 403 de `openapi.yaml` renommées, réponse 500 ajoutée sur SAV-05), architecture V1.1.
- **Statut :** Corrigé

### INC-10 — L’architecture ne reprend pas les codes d’erreur de l’API

- **Sources :** spécification de l’API V1.0 § 5 (point API-B) ; architecture V1.0 § 8.1
- **Constat :** six codes de l’API n’existaient pas dans l’architecture : DELAI_IMPOSE, NON_TROUVE, ETAT_INVALIDE, ACCES_EXISTANT, CONFIRMATION_REQUISE, REQUETE_REFUSEE. MOTIF_REQUIS ne couvrait que le taux de change (l’API l’applique aussi à la modification et à l’annulation) et EXCEDENT_REMBOURSEMENT ignorait les dépenses.
- **Correction :** architecture V1.1 § 8.1 alignée ; point API-B marqué réglé dans la spécification de l’API V1.1.
- **Statut :** Corrigé

### INC-11 — Références périmées et fichier mal nommé

- **Sources :** cahier des charges V2.3 (tableau des documents de référence) ; spécification de l’API V1.0 (page de garde) ; `schema.sql` (en-tête) ; `05_UI_UX/1_WireFrame/lien_figma.md`
- **Constat :**
  - le cahier des charges citait « Exigences V2.3 » et « Cas d’utilisation V1.1 » au lieu des V2.4 et V1.2 ;
  - l’API annonçait un fichier `openapi.json` alors que le fichier est `openapi.yaml` ;
  - l’en-tête de `schema.sql` citait le MLD V1.0 ;
  - `lien_figma.md` des wireframes parlait d’une page « Wireframes lot 1 » alors que la page se nomme « Page 1 ».
- **Correction :** cahier des charges V2.4, spécification de l’API V1.1, `schema.sql` (MLD V1.2) et `lien_figma.md` corrigés.
- **Statut :** Corrigé

### INC-12 — Écran Connexion : fond blanc sur la version téléphone

- **Sources :** maquette Connexion `17:40`
- **Constat :** la version téléphone a un fond blanc, alors que les autres écrans utilisent le fond papier `#F1F3F6`.
- **Proposition :** appliquer le fond papier.
- **Statut :** Ouvert (maquettes non modifiées pour l’instant)

### INC-13 — Références de version encore périmées

- **Sources :** contrôle du 05/12/2026 après le commit `889c776`. Seules les lignes « Documents de référence » des documents ont été contrôlées ; les lignes d’historique des versions, qui citent les versions de leur époque, ne sont pas en cause.
- **Constat :**
  - Spécification de l’API V1.1, § 2 « Documentation vivante » : le texte parle encore du « fichier openapi.json livré avec ce document », alors que le fichier livré est `openapi.yaml` (le chemin `/openapi.json` exposé par FastAPI est correct) ;
  - Spécification de l’API V1.1, page de garde : cite le dictionnaire des données V1.0 au lieu de la V1.1 ;
  - Architecture V1.1, page de garde : cite le MLD V1.1 et le dictionnaire des données V1.0 au lieu des V1.2 et V1.1 ;
  - Exigences V2.4, Cas d’utilisation V1.2 et Critères d’acceptation V1.1 : citent le cahier des charges V2.3 au lieu de la V2.4 ;
  - MCD V1.2 : cite les cas d’utilisation V1.1 et les critères d’acceptation V1.0 au lieu des V1.2 et V1.1.
- **Impact :** aucun sur le contenu fonctionnel. Le lecteur risque de lire une version périmée et de croire que le fichier du contrat est `openapi.json`.
- **Proposition :** corriger les pages de garde concernées à leur prochaine révision et remplacer « openapi.json livré » par « openapi.yaml livré » dans la spécification de l’API.
- **Statut :** Ouvert

### INC-14 — Solde initial : « mouvement d’ouverture » ou valeur stockée ?

- **Sources :** contrat d’API (CPT-02, CPT-09), maquette Mouvements d’un compte, `schema.sql` (`compte_devise.solde_initial_mineur`)
- **Constat :** le contrat et la maquette parlent d’un « mouvement d’ouverture » visible dans le relevé, mais le schéma ne crée aucun mouvement : le solde initial est une valeur de `compte_devise`, figée par le trigger CI-02, et `mouvement_compte` exige une opération.
- **Décision de réalisation (lot 1) :** le relevé CPT-09 ajoute, pour chaque devise du compte, une ligne `nature = OUVERTURE` construite à partir de `compte_devise` (date d’ajout de la devise, solde initial). Aucune opération fictive n’est créée ; le solde reste calculé par `v_solde_compte`.
- **Statut :** Résolu dans le code ; à reporter dans la spécification de l’API

### INC-15 — Origine du taux : `PONCTUEL` (API) ou `SAISI` (base)

- **Sources :** `openapi.yaml` (schéma `Conversion`, `origine_taux`), `schema.sql` (table `conversion`, contrainte `origine_taux IN ('COURANT', 'SAISI')`)
- **Constat :** la même notion porte deux noms.
- **Décision de réalisation (lot 1) :** l’API expose `PONCTUEL` ; la base garde `SAISI`. La correspondance se fait à la frontière, dans le service qui enregistre la conversion (module Saisie).
- **Proposition :** aligner le vocabulaire à la prochaine révision du MLD ou du contrat.
- **Statut :** Ouvert (contourné dans le code)

### INC-16 — CPT-09 : format des lignes du relevé non défini

- **Sources :** `openapi.yaml`, CPT-09 (`elements` sans schéma détaillé)
- **Constat :** le contrat ne décrit pas les champs d’une ligne du relevé.
- **Décision de réalisation (lot 1) :** chaque ligne contient `nature` (`MOUVEMENT` ou `OUVERTURE`), `id`, `operation_id`, `type_operation`, `date`, `description`, `montant` (`Montant`) et `statut` (`ACTIVE` ou `ANNULEE`). Les mouvements des opérations annulées restent visibles et ne comptent pas dans le solde. Tri : date décroissante.
- **Statut :** Résolu dans le code ; à reporter dans le contrat

### INC-17 — `DEVISE_NON_TENUE` listé sur CPT-05 mais pas sur CPT-09

- **Sources :** spécification de l’API V1.1 (table des codes : « Le compte ne tient pas la devise demandée » ; CPT-05) et `openapi.yaml` (CPT-05 : `DEVISE_NON_TENUE, VALIDATION` ; CPT-09 : `VALIDATION`)
- **Constat :** sur CPT-05 (ajout d’une devise), la définition du code ne s’applique pas : la devise ajoutée n’est par nature pas encore tenue. À l’inverse, CPT-09 filtré sur une devise que le compte ne tient pas correspond exactement à la définition, mais le code n’y est pas listé.
- **Décision de réalisation (lot 1) :** le contrat l’emporte. CPT-05 répond `VALIDATION` (champ `devise`) pour une devise inconnue, inactive ou déjà tenue ; CPT-09 répond `VALIDATION` (champ `devise`) pour une devise non tenue.
- **Proposition :** retirer `DEVISE_NON_TENUE` de CPT-05 et l’ajouter à CPT-09.
- **Statut :** Ouvert

### INC-18 — ANA-01 : aucun champ dédié pour nommer un groupe NATURE ou COMPTE

- **Sources :** `openapi.yaml`, `Analyse.lignes` (« Une ligne par groupe (catégorie, nature, compte, mois) ») et `LigneAnalyse` (`categorie_id`, `categorie`, `periode`).
- **Constat :** le schéma ne prévoit que `categorie_id`, `categorie` et `periode`. Une ligne groupée par nature ou par compte n’a ni identifiant ni libellé propre : `categorie_id` n’a de sens que pour le groupement CATEGORIE.
- **Décision de réalisation (L2-AN) :** `categorie` porte le libellé du groupe — nom de la catégorie (CATEGORIE), code de nature (NATURE), nom du compte (COMPTE) ; `categorie_id` reste `null` hors CATEGORIE ; `periode` (AAAA-MM) n’est rempli que pour MOIS. L’interface traduit les codes de nature.
- **Proposition :** ajouter `groupe` et `groupe_id` (ou un `libelle` générique) à `LigneAnalyse` à la prochaine révision du contrat.
- **Statut :** Résolu dans le code ; à reporter dans le contrat

### INC-19 — ANA-01 : le pourcentage n’existe pas dans `LigneAnalyse`

- **Sources :** exigences V2.4, EF-AN-001 (« calculer le montant **et le pourcentage** dépensés dans chaque catégorie ») ; `openapi.yaml`, ANA-01 et `LigneAnalyse`.
- **Constat :** la réponse ne contient aucun champ de pourcentage. Le pourcentage ne peut donc pas être fourni par le serveur sans modifier le contrat.
- **Décision de réalisation (L2-AN) :** l’interface calcule un simple ratio d’affichage entre deux montants déjà fournis par le serveur (`depenses`/`montant` de la ligne et `total`), dans la même devise de référence. Aucun montant financier, aucune conversion et aucun arrondi monétaire ne sont faits côté interface ; le ratio vaut `null` si le total est `null`.
- **Proposition :** ajouter `pourcentage` (texte décimal) à `LigneAnalyse`, ou acter explicitement que cet indicateur est dérivé par l’interface.
- **Résolution (L3-AN, contrat 1.4.0) :** `pourcentage` (avec `groupe` et `libelle`) est servi par ANA-01 et les rapports ; l’interface l’affiche tel quel et ne garde le ratio local qu’en repli d’anciennes réponses.
- **Statut :** Résolu dans le contrat 1.4.0

### INC-20 — ANA-01 : « plus forte hausse » suppose une comparaison de périodes

- **Sources :** exigences V2.4, EF-AN-003 (« classer les catégories selon les montants dépensés et identifier la plus forte hausse ») ; `openapi.yaml`, ANA-01 (une seule période) et ANA-03 (comparaison de deux périodes, lot 3).
- **Constat :** ANA-01 ne reçoit qu’une période : elle peut classer les catégories par montant, mais pas calculer une hausse par rapport à une période de référence.
- **Décision de réalisation (L2-AN) :** ANA-01 fournit le classement par montant décroissant (EF-AN-001, EF-AN-002, RB-AN-003). La « plus forte hausse » est portée par ANA-03 au lot 3, avec deux périodes.
- **Résolution (L3-AN, contrat 1.4.0) :** ANA-03 expose `plus_forte_hausse`, `classement` et `variation_pct` par ligne ; les rapports réutilisent le même calcul.
- **Statut :** Résolu dans le contrat 1.4.0

### INC-21 — §12.11 : conversion des totaux de période au taux de chaque opération

- **Sources :** règles métier V1.3, §12.11 (« Les totaux d’une période (revenus, dépenses) sont la somme des montants de chaque opération convertis au taux appliqué à cette opération ») ; EF-FX-010 (une modification du taux courant ne recalcule pas les opérations passées) ; `schema.sql` (`operation` ne stocke pas de taux, `taux_change.fixe_le` historise les fixations) ; TDB-01 et ANA-01.
- **Constat :** pour une dépense ou un revenu en devise non de référence, aucun taux n’est attaché à l’opération. Les services `tableau` et `analyses` convertissent les agrégats au taux courant (`taux_change` le plus récent), ce qui peut faire varier un total de période après une modification du taux.
- **Décision de réalisation (L2-AN) :** ANA-01 suit le comportement déjà en place pour TDB-01, afin que deux indicateurs de la même période restent cohérents entre eux. Aucun champ du contrat ANA-01 ne permet d’exposer le taux utilisé.
- **Proposition :** trancher globalement — soit lire le taux historisé à la date de chaque opération, soit stocker le taux appliqué sur l’opération — puis aligner TDB-01, ANA-01 et ANA-03, et exposer le taux utilisé lorsque §12.11 l’exige.
- **Statut :** Ouvert (contourné pour rester cohérent avec les indicateurs existants)

### INC-22 — `v_depense_nette` ne convertit pas un remboursement d’une autre devise

- **Sources :** `schema.sql`, vue `v_depense_nette` (`o.montant_mineur - SUM(ro.montant_mineur)`) ; `openapi.yaml`, OPE-07 (le remboursement porte sa propre `devise`) ; EF-FX-009 et §12.11 (les devises ne s’additionnent jamais directement).
- **Constat :** la vue soustrait des unités mineures de deux opérations sans vérifier leur devise. Un remboursement en CDF sur une dépense en USD produirait un net faux. ANA-01 utilise cette vue pour son mode `net=true` par défaut.
- **Décision de réalisation (L2-AN) :** la vue existante est utilisée telle quelle ; aucun remboursement de dépense n’est encore implémenté, donc le défaut est latent. ANA-01 n’ajoute aucune conversion implicite.
- **Proposition :** avant OPE-07, convertir chaque remboursement au taux qui lui est appliqué vers la devise de la dépense, ou exposer le net par devise ; puis couvrir le cas par un test.
- **Décision d’alignement (contrat 1.2.0, 10/12/2026) :** OPE-07 reçoit `taux` et `excedent: REFUSER|QUALIFIER` ; chaque remboursement stocke `montant_applique_mineur` (en devise de la dépense) et `conversion_id` (migration 004), et `v_depense_nette` somme les montants appliqués. `QUALIFIER` scinde l’excédent en opération « À qualifier » liée (`EXCEDENT_DE`) avec son propre mouvement ; le refus expose `restant_remboursable` et `excedent` dans `details`. Couvert par des tests (remboursement mono-devises, excédent qualifié, autre devise convertie).
- **Statut :** Résolu dans le contrat et le code

### INC-23 — `A_QUALIFIER` (contrat) contre `INCONNU` (base), et sens absent de `Operation`

- **Sources :** `openapi.yaml`, schéma `Operation` (énumération incluant `A_QUALIFIER`) et OPE-08 (`sens` : `ENTREE`/`SORTIE`) ; `schema.sql`, ligne 106 (`type_operation ... 'INCONNU'`) et vue `v_a_qualifier` ; EF-TR-034 et EF-TR-035.
- **Constat :** le contrat expose les opérations provisoires sous le type `A_QUALIFIER`, alors que la base les stocke sous `INCONNU`. Le schéma `Operation` n’expose par ailleurs aucun sens, alors que la file de traitement (UC-020) doit distinguer une entrée d’une sortie d’argent.
- **Décision de réalisation (L3-TR) :** le stockage `INCONNU` est inchangé (triggers D-03/D-04, vue `v_a_qualifier`, excédents de remboursement des dettes) ; le mapping vers `A_QUALIFIER` se fait à la frontière de l’API (OPE-08, OPE-09 et lecture HIS-01/HIS-02, y compris le filtre `type_operation=A_QUALIFIER`). Le sens, déduit du signe du mouvement de compte, est ajouté en champ additif uniquement à la réponse OPE-09.
- **Proposition :** aligner le contrat et la base sur un même code, et ajouter le sens au schéma `Operation` si la file de qualification doit l’afficher partout.
- **Décision d’alignement (contrat 1.2.0, 10/12/2026) :** le stockage `INCONNU` reste inchangé et documenté comme tel ; OPE-09 référence le nouveau schéma `OperationAQualifier` (`Operation` + `sens` requis), conforme au champ additif déjà servi. OPE-10 documente le même mapping.
- **Statut :** Résolu dans le contrat et le code (mapping + `OperationAQualifier`)

### INC-24 — OPE-11 ne définit ni critères de détection ni tolérance

- **Sources :** `openapi.yaml`, OPE-11 (aucun paramètre ; réponse `Doublon` sans critère ni indice) ; EF-TR-036 ; règles métier V1.3, §12.3 ; paramètre `tolerance_doublon_jours` de `schema.sql`.
- **Constat :** le contrat ne précise ni les critères qui font deux opérations « ressemblantes », ni la tolérance de date réglable. La description similaire « renforce le signalement » (EF-TR-036), mais aucun champ de `Doublon` ne permet de l’exposer.
- **Décision de réalisation (L3-TR) :** critères des règles métier §12.3 appliqués — même type, même compte, même devise, même montant, écart de dates au plus égal à `tolerance_doublon_jours` (défaut 1 jour, bornes 0 à 30) ; sont exclues les paires déjà décidées et celles issues de deux prévisions distinctes. La similarité de description n’est pas utilisée comme critère, faute de pouvoir l’exposer ou la justifier côté contrat.
- **Proposition :** définir les critères et la tolérance dans le contrat (paramètre et/ou schéma), et un champ d’évaluation si la similarité de description doit être présentée.
- **Décision d’alignement (contrat 1.2.0, 10/12/2026) :** OPE-11 documente les critères du §12.3 et la tolérance `tolerance_doublon_jours` (défaut 1, bornes 0–30) ; le schéma `Doublon` gagne `description_similaire` (booléen requis, normalisation casse/accents/ponctuation, égalité ou inclusion). Le signalement à la saisie (409 `DOUBLON_POTENTIEL` d’OPE-01/OPE-02, `details.operation_existante`/`description_similaire`, contournement par `confirmer_doublon=true`) est documenté et implémenté ; la fusion reste réservée à OPE-12.
- **Statut :** Résolu dans le contrat et le code

### INC-25 — OPE-12 n’accepte pas le report de champs complémentaires

- **Sources :** `openapi.yaml`, OPE-12 (corps : deux identifiants et `decision`) ; EF-TR-038 ; règles métier §12.3 ; critères CA-AQ-07 ; `05_UI_UX/1_WireFrame/L3-TR-UX.md`, §4.
- **Constat :** EF-TR-038 demande que, lors d’une fusion, les informations complémentaires de la copie (note, catégorie, nature, description) puissent être reportées sur l’opération d’origine, sans modifier son montant. Le corps OPE-12 ne prévoit aucun champ pour ce report.
- **Décision de réalisation (L3-TR) :** `FUSIONNEE` conserve l’opération d’origine, annule la copie avec un lien `DOUBLON_DE` et un motif explicite, sans report de champs ; l’interface signale cette limite au moment de la confirmation plutôt que de laisser croire à une fusion complète.
- **Proposition :** étendre le corps OPE-12 (champs à reporter) avant de présenter la fusion comme complète.
- **Décision d’alignement (contrat 1.2.0, 10/12/2026) :** le corps OPE-12 reçoit `champs_a_reporter` (NOTE, DESCRIPTION, CATEGORIE, NATURE), valide uniquement avec `FUSIONNEE` ; les valeurs sont lues sur l’opération annulée (jamais envoyées par le client), un champ vide sur la copie ou une catégorie/nature entre types différents donne 422, chaque report est journalisé et le montant de l’originale ne change jamais.
- **Statut :** Résolu dans le contrat et le code

### INC-26 — Modèle de règlement d’une dépense : paiement initial, devise de contrôle et mouvements

- **Sources :** `openapi.yaml` 1.1.0, OPE-02/OPE-05 (aucun paiement initial, `sources` générique, `Paiement.montant` seul) ; EF-TR-026 (« devise de référence ») ; CA-TR-10 (60 USD puis 40 000 CDF, restant 20 USD) ; MCD (`PAIEMENT.montant` en devise de la dépense, `ALLOCATION` avec conversion, `MOUVEMENT_COMPTE.allocation_id`) ; `schema.sql` (triggers CI-06, D-03/D-04, CI-05).
- **Constat :** la création d’une dépense débitaient le montant total et créait un paiement du montant total, donc OPE-05 ne pouvait jamais ajouter un paiement (plafond CI-06) ; la formulation « devise de référence » d’EF-TR-026 ne disait pas quelle devise contrôle le total.
- **Décisions D1/D2 (contrat 1.2.0, 10/12/2026) :** OPE-02 accepte un `paiement_initial` (montant, devise, taux, date) qui finance le premier règlement — absent, la dépense est réglée en totalité ; le solde n’est débité que du montant réellement payé, par un mouvement de compte par allocation (en devise du paiement, `allocation_id`), la part imputée étant convertie en devise de la dépense et contrôlée contre son montant (nouveau code 422 `EXCEDENT_PAIEMENT`). La devise de contrôle est la devise de la dépense (MCD, CA-TR-10), non la devise de référence des indicateurs. Au passage, deux défauts latents du code de saisie ont été corrigés et prouvés par test : `SaisieRepository.compte()` retournait les noms de colonnes (`tuple(RowMapping)`), ce qui rendait `COMPTE_INACTIF` inopérant sur ce chemin, et la devise de base des conversions insérées valait la devise source au lieu de la devise de base de la paire (USD), ce qui faisait échouer le trigger CI-05 en CDF→USD.
- **Statut :** Résolu dans le contrat et le code

### INC-27 — Occurrences de récurrence : calculées sans identité, mais PRV-09 exige un `id`

- **Sources :** `openapi.yaml` 1.2.0, PRV-10 (liste d’objets non typés) et PRV-09 (réalisation par identifiant de prévision) ; décision D-15/V-06 du MCD (« une prévision n’est écrite que lorsqu’une occurrence est saisie, réalisée, reportée ou annulée ») ; EF-PV-005 (modifier « cette occurrence ou les suivantes »).
- **Constat :** si les occurrences futures ne sont jamais stockées, l’utilisateur ne peut ni réaliser, ni reporter, ni annuler une occurrence à venir identifiée par PRV-10, et la portée « cette occurrence » est inapplicable.
- **Décision d’alignement (contrat 1.3.0, 11/12/2026) :** PRV-10 matérialise à la demande les occurrences des récurrences actives dans la fenêtre demandée — bornée à 366 jours et 500 occurrences nouvelles (422 sinon) — avec un index unique `(recurrence_id, date_theorique)` qui rend la génération idempotente ; la première occurrence est écrite dès la création (PRV-02). Les occurrences ne sont donc pas stockées « toutes en avance », mais chacune devient une prévision ordinaire dès qu’elle est générée, saisie, réalisée, reportée ou annulée, ce qui précise D-15 sans la contredire dans son principe.
- **Statut :** Résolu dans le contrat et le code

### INC-28 — Règlements partiels d’une prévision : restant, conversion et dépassement non modélisés

- **Sources :** EF-PV-003/004 et CA-PV-04 (plusieurs paiements partiels, montant restant, clôture avec solde impayé, dépassement) ; `openapi.yaml` 1.2.0, PRV-09 (`montant_reel` sans `devise`) et schéma `Prevision` (`montant_estime` confondant montant et estimation) ; `schema.sql` (aucune table de règlement de prévision).
- **Constat :** rien ne permettait de suivre le total réglé d’une prévision, de convertir un paiement dans une autre devise vers la devise prévue, ni de nommer l’indicateur d’estimation (`PREVISION.montant_estime` est un booléen en base, alors que le contrat l’employait pour le montant).
- **Décision d’alignement (contrat 1.3.0, 11/12/2026) :** le contrat expose `montant` + `estimation` (booléen), `compte_suggere_id`, `date_theorique`/`date_ajustee` et les totaux `montant_paye`/`montant_restant`/`depassement` ; PRV-09 reçoit la `devise` réellement débitée et un `taux` ponctuel facultatif. La migration 005 crée `prevision_reglement` (un paiement, un montant appliqué dans la devise de la prévision, `conversion_id` si conversion) ; chaque réalisation, liaison manuelle (OPE-02), paiement ultérieur (OPE-05) ou qualification (OPE-10) y enregistre un règlement dans la même transaction. La prévision passe à `REALISEE` quand le total réglé atteint le montant prévu ; le dépassement est exposé, jamais absorbé.
- **Statut :** Résolu dans le contrat et le code

### INC-29 — Fréquences quotidienne et personnalisée absentes du modèle retenu

- **Sources :** règles métier V1.3 consolidée, §6 (« fréquence quotidienne, hebdomadaire, mensuelle, annuelle ou personnalisée ») ; MCD, dictionnaire des données et `schema.sql` (`frequence` limitée à HEBDOMADAIRE, MENSUELLE, ANNUELLE).
- **Constat :** la fréquence quotidienne et la fréquence personnalisée (intervalle libre) n’ont aucun support dans le schéma ni dans le contrat.
- **Décision de réalisation (L3-PV) :** les trois fréquences modélisées sont implémentées ; les deux autres sont différées et devront être ajoutées au schéma (champs d’intervalle) avant d’être exposées. Le rapprochement des frais réels se fait par libellé, à défaut de création d’une ligne de frais sans prévision correspondante.
- **Statut :** Différé (couvert partiellement : 3 fréquences sur 5)

### INC-30 — Une dépense répartie entre plusieurs prévisions n’est pas supportée

- **Sources :** EF-PV-003 (« Une dépense réelle existante peut être associée à une ou plusieurs prévisions ») et UC-050 ; `schema.sql` (`depense.prevision_id` unique) ; `openapi.yaml` 1.2.0 (OPE-02 et PRV-09 ne portent qu’un seul `prevision_id`).
- **Constat :** une dépense ne peut être rattachée qu’à une seule prévision ; la répartition d’une même dépense entre plusieurs prévisions est impossible.
- **Décision de réalisation (L3-PV) :** comportement actuel conservé et signalé ; la table `prevision_reglement` (uniquement contrainte par `paiement_id` unique) prépare l’évolution vers une répartition explicite par montants, sans changement de structure majeur.
- **Statut :** Différé

### INC-31 — Jours non ouvrés : samedi et dimanche par défaut, sans jours fériés

- **Sources :** EF-PV-009 et règles V1.3, §6 (conserver, avancer ou reporter la date tombant un jour non ouvré) ; aucun calendrier de jours fériés dans le projet.
- **Constat :** la notion de jour non ouvré n’est définie nulle part ; les jours fériés locaux varieraient selon le lieu et l’année.
- **Décision de réalisation (L3-PV) :** les jours non ouvrés sont les samedis et dimanches par défaut, réglables par le paramètre `jours_non_ouvres` (1 = lundi … 7 = dimanche, séparés par des virgules, validé comme les autres paramètres) ; il n’y a pas de jours fériés en V1. La date théorique et la date ajustée sont conservées sur chaque occurrence.
- **Statut :** Décidé et implémenté

### INC-19 — Pourcentage dans `LigneAnalyse` (contrat 1.4.0)

- **Constat :** EF-AN-001 exige montant **et pourcentage** par catégorie ; le schéma ne portait que le montant et l’interface recalculait la part.
- **Décision (L3-AN, D-AN-1) :** `LigneAnalyse` gagne `groupe`, `libelle` et `pourcentage` (texte décimal à deux décimales, `null` si total indisponible ou nul) ; ANA-01 et les rapports les remplissent, l’interface les affiche sans recalculer (repli local uniquement pour d’anciennes réponses).

### INC-20 — Plus forte hausse portée par ANA-03 (contrat 1.4.0)

- **Constat :** « plus forte hausse » (EF-AN-003) suppose deux périodes, alors qu’ANA-01 n’en décrit qu’une.
- **Décision (L3-AN, D-AN-1/D-AN-4) :** ANA-03 calcule `plus_forte_hausse` (plus grande variation positive) et le classement par montant de la période comparée ; l’interface affiche ces champs sans les redériver.

### INC-32 — Schémas dédiés pour ANA-02/03 et RAP-01/02 (contrat 1.4.0)

- **Constat :** ANA-02, ANA-03, RAP-01 et RAP-02 renvoyaient le schéma générique `Analyse`, qui ne peut exprimer ni habitudes, ni ventilation, ni budgets de rapport, ni taux d’épargne (EF-AN-004/005/009/010, EF-RA-001/002).
- **Décision (L3-AN) :** nouveaux schémas `AnalyseHabitudes`, `ComparaisonPeriodes`, `RapportMensuel`, `SyntheseAnnuelle` (+ `Constat`, `VentilationDepenses`, `DepassementBudget`, `BudgetRapport`, `ComparaisonTotaux`) ; les réponses des quatre opérations sont remplacées en version mineure du contrat, sans rupture pour ANA-01/TDB.

### INC-33 — Net partout : tableau de bord et budgets alignés sur les analyses

- **Constat :** `TableauRepository.depenses()`/`repartition()`/`evolution()` et `BudgetsRepository.depenses_periode()` sommaient le brut `operation.montant_mineur`, alors que le champ s’appelle `depenses_nettes` et qu’ANA-01 utilise `v_depense_nette` ; CA-RA-01 (bilan identique au tableau de bord) était donc faux dès qu’un remboursement existait.
- **Décision (L3-AN, D-AN-5) :** les quatre requêtes somment `v_depense_nette.net_mineur` ; un test croisé vérifie TDB = ANA-01 = suivi budgétaire = bilan mensuel après remboursement partiel.

### INC-34 — Règles des petites dépenses et des répétitives (D-AN-2, D-AN-3)

- **Constat :** EF-AN-004/005 et CA-AN-01 nomment « petite dépense », « cumul significatif » et « dépense répétitive » sans seuil ni règle (« lorsque les données sont suffisantes », RB-AN-004).
- **Décision (L3-AN) :** seuil `seuil_petite_depense` en devise de référence (défaut 5,00, paramètre modifiable) ; cumul significatif = au moins 3 dépenses et au moins 5 % des dépenses nettes de la période ; répétitive = groupe (catégorie, description normalisée) d’au moins 3 occurrences dont tous les montants sont à moins de 20 % de la médiane. Les dépenses sans description ne sont jamais regroupées (limite assumée : la détection dépend de la description saisie). Les règles sont écrites dans les descriptions du contrat 1.4.0 et rappelées dans chaque réponse (`regle_significativite`).

### INC-35 — Consommation budgétaire limitée à la devise du budget (différé)

- **Constat :** `depenses_periode` ne compte que les dépenses dans la devise du budget ; un budget USD ignore les dépenses CDF même convertibles.
- **Décision (L3-AN) :** comportement conservé et partagé entre l’écran Budgets et les rapports (le calcul de suivi est factorisé dans `ServiceBudgets._suivi_periode`) ; convertir les dépenses dans la devise du budget changerait BUD-06 et doit être tranché globalement.

### INC-36 — Sémantique des dépenses prévisionnelles (D-AN-4)

- **Constat :** EF-AN-009 distingue réelles / non planifiées / prévisionnelles sans dire si les prévisionnelles sont le montant prévu ou le restant, ni si les trois forment une partition ; CA-AN-03 précise seulement qu’une non planifiée est une dépense réelle sans prévision ni limite de budget.
- **Décision (L3-AN) :** `depenses_reelles` = net total ; `depenses_planifiees` = réelles liées à une prévision ou en catégorie budgétée ; `depenses_non_planifiees` = réelles ni liées ni budgétées (sous-ensemble des réelles, `null` sans budget ni prévision) ; `depenses_previsionnelles` = restant à payer des prévisions non réalisées/annulées à date effective dans la période. L’interface libelle « Dont planifiées / Dont non planifiées » pour ne pas suggérer une partition.

### INC-37 — `taille_octets` absent de la table `sauvegarde`

- **Constat :** le schéma `Sauvegarde` du contrat exige `taille_octets`, mais la table ne stocke que nom, dates, type, empreinte et version.
- **Décision (L4-SA, D-SV-1) :** migration 007 ajoutant la colonne (remplie à la création), `schema.sql` inchangé — les migrations portent les évolutions de colonnes, comme en 005.

### INC-38 — SAV-04/SAV-05/EXP-01 incomplets dans le contrat

- **Constat :** SAV-04 renvoyait un objet libre sans propriétés, SAV-05 ne déclarait pas le 404 pour un identifiant inconnu, et le filtre `statut` d’EXP-01 n’était pas énuméré alors que HIS-01 l’est (`ACTIVE`/`ANNULEE`).
- **Décision (L4-SA, contrat 1.5.0) :** schéma `ExecutionSauvegardeAutomatique` typé, 404 ajouté à SAV-05, entrée nommée `RestaurationEntree`, énumération de `statut` alignée sur HIS-01.

### INC-39 — Restauration : session et fiches du cliché restauré

- **Constat :** le cliché d’une sauvegarde précède l’insertion de sa propre fiche (le fichier est copié, puis la fiche est écrite) : la base restaurée ne contient ni la fiche de la sauvegarde restaurée, ni celle de la sauvegarde de sécurité créée juste avant. La session courante, postérieure au cliché, peut aussi ne plus exister après restauration.
- **Décision (L4-SA, D-SV-3) :** après remplacement et réouverture, les fiches de la cible et de la sécurité sont réinscrites si absentes (mêmes nom, empreinte, version, taille et dates), puis la fiche de restauration `REUSSIE` ; une fiche `ECHEC` est journalisée avant tout remplacement refusé. L’utilisateur peut devoir se reconnecter après une restauration : l’interface retombe sur l’écran de connexion via le garde de session existant.

### INC-40 — EXP-02 sans filtres pour les transactions

- **Constat :** EXP-02 ne portait que `rapport`, `format`, `mois` et `annee` : exporter les transactions en Excel/PDF revenait à la période par défaut sans aucun des filtres d’EXP-01.
- **Décision (L5-SA, contrat 1.6.0) :** les filtres d’EXP-01 (`periode`, `debut`, `fin`, `compte_id`, `categorie_id`, `type_operation`, `statut`) sont ajoutés à EXP-02, utilisés seulement pour `rapport=TRANSACTIONS` ; `mois` reste requis pour MENSUEL et `annee` pour ANNUEL.

### INC-41 — Notifications externes : contrat non typé, aucun connecteur local

- **Constat :** ALE-04/ALE-05 répondaient par un objet libre ; et l’application locale n’a aucun moyen d’envoyer un e-mail ou un message (EF-AL-005 : notifications facultatives).
- **Décision (L5-AL, D-L5-4/D-L5-5, contrat 1.6.0) :** schémas `NotificationExterneEntree`, `NotificationExterne` et `NotificationExterneVue` typés ; configuration persistée (migration 008, désactivée par défaut) ; sans connecteur configuré (`envoi_actif=false`), chaque nouvelle alerte est journalisée `NON_ENVOYEE` avec une raison explicite, dans la même transaction que l’évaluation, sans répétition. Un connecteur futur branchera les statuts EN_ATTENTE/ENVOYEE.

### INC-42 — Version web : PostgreSQL à la place de SQLite

- **Constat :** la version web doit être accessible sur Internet et depuis un mobile ; or l’application est conçue autour de SQLite : fichier unique (`Config.db_path`), `PRAGMA` (`user_version`, WAL, `foreign_keys`), schéma et migrations en dialecte SQLite, sauvegarde/restauration par copie du fichier (`backup()` SQLite, `remplacer_par`).
- **Décision (M0) :** la version web utilise **PostgreSQL uniquement** ; SQLite est réservé à la future version exécutable locale. Le portage est planifié par modules (M0 fondations, M1 noyau base, M2 schéma/migrations, puis modules métier, sauvegardes web, déploiement, tests/observabilité). M0 ajoute `FINTRACK_DATABASE_URL` (normalisée vers `postgresql+psycopg://`, tout autre moteur refusé), le driver `psycopg 3`, un PostgreSQL local `docker compose`, un script de vérification de connexion et ses tests. Le noyau PostgreSQL (M1) est livré : `DatabasePostgres` (`app/core/database_postgres.py`) fournit le moteur SQLAlchemy/psycopg 3, les transactions d’écriture et de lecture, la table `schema_version` et l’application des scripts `database/migrations_postgres/NNN_*.sql` ; il est couvert par des tests unitaires sans serveur et un test d’intégration sur base jetable (`FINTRACK_TEST_DATABASE_URL`). Le schéma PostgreSQL (`database/schema_postgres.sql`) et le basculement de l’application sur ce moteur arrivent au module M2 ; le moteur SQLite reste branché temporairement jusque-là, et un avertissement au démarrage le signale si `FINTRACK_DATABASE_URL` est défini.

**M2** — `FINTRACK_DATABASE_URL` sélectionne PostgreSQL. Une base PostgreSQL neuve démarre directement au schéma v8. Le mode local sans URL utilise SQLite. Les écritures sont sérialisées par schéma PostgreSQL et les tests comparent les deux moteurs sur des données fictives. Le portage des sauvegardes web et l’isolation des testeurs avec données réelles restent à traiter.

## Historique du registre

| Date | Modification |
|---|---|
| 05/12/2026 | Création : INC-01 à INC-08 |
| 05/12/2026 | Décisions sur INC-01 à INC-08 ; INC-01 corrigé ; ajout et correction de INC-09 à INC-11 ; ajout de INC-12 |
| 05/12/2026 | Revérification du contrat d’API V1.1 : codes d’erreur cohérents ; ajout de INC-13 |
| 05/12/2026 | Module Comptes et devises : ajout de INC-14 à INC-17 |
| 08/12/2026 | Module Analyses (L2-AN) : ajout de INC-18 à INC-22 ; synthèse complétée avec INC-14 à INC-17 |
| 10/12/2026 | Module Saisie avancée (L3-TR, sous-ensemble non bloqué) : ajout de INC-23 à INC-25 ; synthèse complétée avec INC-18 à INC-22 |
| 10/12/2026 | Alignement du contrat API 1.2.0 (décisions D1–D7) : OPE-02 `paiement_initial`, OPE-05 multi-devises, OPE-07 `taux`/`excedent`, OPE-09 `OperationAQualifier`, OPE-10 six natures, OPE-11 critères + `description_similaire`, OPE-12 `champs_a_reporter` ; INC-22 à INC-25 résolus, ajout de INC-26 |
| 11/12/2026 | Implémentation L3-TR complète (OPE-05, OPE-07, OPE-10, report OPE-12) : migration 004, suites backend et frontend vertes |
| 11/12/2026 | Alignement du contrat API 1.3.0 + L3-PV (PRV-01 à PRV-11) : occurrences matérialisées bornées, `prevision_reglement`, migration 005, planificateur S-06 ; ajout de INC-27 à INC-31 |
| 11/12/2026 | Contrat 1.4.0 + L3-AN (ANA-02/03, RAP-01/02) : schémas dédiés, pourcentage ANA-01, règles D-AN-2 à D-AN-5, migration 006 ; INC-19/INC-20 résolus, INC-33 corrigé, ajout de INC-32 à INC-36 (INC-21 toujours ouvert, différé) |
| 13/12/2026 | Contrat 1.5.0 + L4-SA (SAV-01 à SAV-06, EXP-01) : restauration atomique en 5 temps, sauvegarde automatique par S-06, CSV tableur, migration 007 ; ajout de INC-37 à INC-39 |
| 14/12/2026 | Contrat 1.6.0 + lot 5 (EXP-02, ALE-04/05) : export Excel/PDF aux chiffres de RAP/EXP-01, notifications externes configurables et journalisées, migration 008 ; ajout de INC-40 et INC-41 ; V1 complète (66/66 UC) |
| 15/12/2026 | M0 PostgreSQL (version web) : `FINTRACK_DATABASE_URL` normalisée vers psycopg 3, driver ajouté, PostgreSQL local `docker compose`, script de vérification et tests de configuration ; ajout de INC-42 (migration SQLite → PostgreSQL planifiée par modules) |
| 17/12/2026 | M1 PostgreSQL (version web) : `DatabasePostgres` (moteur SQLAlchemy/psycopg 3, transactions, table `schema_version`, exécution des migrations `migrations_postgres`), tests unitaires et test d’intégration sur base jetable ; l’application reste sur SQLite jusqu’à M2 (schéma et basculement) | 346 tests backend réussis, 2 tests d’intégration ignorés par défaut (réussis sur PostgreSQL 18.4 temporaire) |
