-- Migration 003 : la liste fermée des thèmes (F2, ELS-24, ADR-0008).
-- Elle remplit la table themes créée par 001. Seuls le slug et le nom
-- vivent en base : station_themes et moments pointent vers ces lignes. Les
-- étiquettes Radio Browser de chaque thème et son voisin sont un réglage,
-- rangé dans api/src/config/themes.js ; un test vérifie que les deux listes
-- restent identiques.
-- Ce fichier ne se modifie plus une fois appliqué ; ajouter, renommer ou
-- retirer un thème passe par une nouvelle migration.
INSERT INTO themes (slug, name) VALUES
  ('afrobeats', 'Afrobeats'),
  ('highlife', 'Highlife'),
  ('salsa', 'Salsa'),
  ('cumbia', 'Cumbia'),
  ('vallenato', 'Vallenato'),
  ('reggaeton', 'Reggaeton'),
  ('arabesk', 'Arabesk'),
  ('turku', 'Türkü'),
  ('jazz', 'Jazz'),
  ('rock', 'Rock'),
  ('fado', 'Fado');
