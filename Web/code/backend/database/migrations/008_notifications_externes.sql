-- Migration 008 : notifications externes (L5-AL, ALE-04/ALE-05, contrat 1.6.0, EF-AL-005).
-- Configuration unique (id = 1), désactivée par défaut : les notifications externes
-- sont facultatives. Le journal est en lecture seule (insertions uniquement) :
-- sans connecteur d'envoi configuré, chaque tentative est journalisée NON_ENVOYEE.
CREATE TABLE notification_externe_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  canal TEXT CHECK (canal IS NULL OR canal IN ('EMAIL', 'MESSAGERIE')),
  actif INTEGER NOT NULL DEFAULT 0 CHECK (actif IN (0, 1)),
  destination TEXT,
  modifie_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE notification_externe (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  alerte_id INTEGER NOT NULL REFERENCES alerte (id) ON DELETE RESTRICT,
  canal TEXT NOT NULL CHECK (canal IN ('EMAIL', 'MESSAGERIE')),
  destination TEXT NOT NULL,
  statut TEXT NOT NULL CHECK (statut IN ('EN_ATTENTE', 'ENVOYEE', 'NON_ENVOYEE')),
  raison TEXT,
  cree_le TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX idx_notification_externe_alerte ON notification_externe (alerte_id);

CREATE TRIGGER trg_notification_externe_no_update BEFORE UPDATE ON notification_externe BEGIN SELECT RAISE(ABORT, 'journal des notifications en lecture seule'); END;
CREATE TRIGGER trg_notification_externe_no_delete BEFORE DELETE ON notification_externe BEGIN SELECT RAISE(ABORT, 'journal des notifications en lecture seule'); END;

INSERT INTO notification_externe_config (id, canal, actif, destination) VALUES (1, NULL, 0, NULL);
