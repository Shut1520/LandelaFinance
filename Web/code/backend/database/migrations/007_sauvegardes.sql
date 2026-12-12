-- Migration 007 : sauvegardes et restaurations (L4-SA, SAV-01 à SAV-06, contrat 1.5.0).
-- taille_octets est exigé par le schéma Sauvegarde du contrat ; il est rempli à la
-- création de chaque sauvegarde. Aucune autre modification : les tables sauvegarde
-- et restauration existent depuis le schéma initial.
ALTER TABLE sauvegarde ADD COLUMN taille_octets INTEGER NOT NULL DEFAULT 0;
