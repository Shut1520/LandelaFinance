-- Migration 006 : analyses et rapports (L3-AN, ANA-02 à RAP-02, contrat 1.4.0).
-- Seuil des petites dépenses en devise de référence (décision D-AN-2, EF-AN-005) :
-- modifiable dans Paramètres (PAR-02). Aucune autre modification de schéma :
-- les analyses sont calculées depuis les vues et tables existantes.
INSERT OR IGNORE INTO parametre (cle, valeur, description)
VALUES ('seuil_petite_depense', '5.00', 'Seuil des petites dépenses en devise de référence (ANA-02, décision D-AN-2)');
