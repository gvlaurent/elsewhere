-- Migration 004 : la position de chaque lieu sur la carte du monde (ELS-80,
-- ADR-0017). Sur ordinateur, chaque lieu devient une petite antenne posée
-- sur la carte en pixels ; il faut pour cela sa latitude et sa longitude.
--
-- Les deux colonnes acceptent NULL : un lieu ajouté plus tard sans position
-- n'a simplement pas d'antenne sur la carte (il reste dans le menu « Lieu »).
-- numeric(4,2) et numeric(5,2) : deux décimales, soit environ 1 km, bien
-- plus fin qu'une case de la carte (3 degrés, plus de 300 km).
-- Les CHECK refusent une position impossible (latitude de -90 à 90,
-- longitude de -180 à 180), et une position à moitié remplie.
ALTER TABLE places
  ADD COLUMN latitude numeric(4, 2) CHECK (latitude BETWEEN -90 AND 90),
  ADD COLUMN longitude numeric(5, 2) CHECK (longitude BETWEEN -180 AND 180),
  ADD CONSTRAINT places_position_complete CHECK ((latitude IS NULL) = (longitude IS NULL));

-- Position du centre-ville des six lieux de départ, arrondie à deux
-- décimales. Source publique : GeoNames (https://www.geonames.org/, licence
-- CC BY 4.0), fiche de chaque ville, relevée le 29/11/2026 :
--   Dakar     2253354  14.6937, -17.44406
--   Lagos     2332459   6.45407,  3.39467
--   Accra     2306104   5.55602,  -0.1969
--   Bogotá    3688689   4.60971, -74.08175
--   Istanbul   745044  41.01384,  28.94966
--   Lisbonne  2267057  38.72509,  -9.1498
-- Les mêmes valeurs sont dans api/src/config/starting-places.js, que
-- l'import réécrit : une base vide (tests, nouvelle installation) les reçoit
-- au premier import, une base qui a déjà ces lieux les reçoit ici.
-- Sur une base vide, ces UPDATE ne touchent aucune ligne, sans erreur.
UPDATE places SET latitude = 14.69, longitude = -17.44 WHERE country_code = 'SN' AND name = 'Dakar';
UPDATE places SET latitude = 6.45, longitude = 3.39 WHERE country_code = 'NG' AND name = 'Lagos';
UPDATE places SET latitude = 5.56, longitude = -0.20 WHERE country_code = 'GH' AND name = 'Accra';
UPDATE places SET latitude = 4.61, longitude = -74.08 WHERE country_code = 'CO' AND name = 'Bogotá';
UPDATE places SET latitude = 41.01, longitude = 28.95 WHERE country_code = 'TR' AND name = 'Istanbul';
UPDATE places SET latitude = 38.73, longitude = -9.15 WHERE country_code = 'PT' AND name = 'Lisbonne';
