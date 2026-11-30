-- Migration 005 : chaque station dit si son flux donne ses titres (ELS-89,
-- ADR-0022). La commande d'import lit le flux de chaque station « à
-- tester » une fois, avec le lecteur ICY et la classification stricte
-- (ADR-0010), et range ici le résultat.
--
-- gives_titles : true (« oui », un titre accepté a été lu), false (« non » :
-- textes refusés, pas de métadonnées, flux injoignable), NULL (« pas encore
-- testé », l'état de toute station tout juste importée).
-- titles_checked_at : la date de ce test, qui décide quand le refaire
-- (30 jours plus tard, constante du service titles-check-service.js).
--
-- Les deux colonnes acceptent NULL, sans valeur par défaut : les stations
-- déjà en base deviennent « pas encore testées », et l'ajout est immédiat.
-- La contrainte CHECK refuse un état sans date ou une date sans état,
-- comme last_title et last_title_read_at.
ALTER TABLE stations
  ADD COLUMN gives_titles boolean,
  ADD COLUMN titles_checked_at timestamptz,
  ADD CONSTRAINT stations_titles_check_complete
    CHECK ((gives_titles IS NULL) = (titles_checked_at IS NULL));
