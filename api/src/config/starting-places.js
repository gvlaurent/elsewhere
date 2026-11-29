// Rôle : la première liste de lieux d'Elsewhere, lue par la commande
// d'importation des stations (npm run stations:import, ELS-22).
//
// Source : validée par Gabriel le 28/11/2026, à partir des personas et des
// thèmes du PRD (docs/prd.md, section 3) : Dakar pour Aminata, Lagos et
// Accra pour le « highlife » de Julien, Bogotá pour la cumbia, Istanbul pour
// le rock turc, Lisbonne pour le fado.
//
// Chaque lieu donne ce que la table places attend (nom, pays, fuseau IANA
// pour l'heure locale) et, en plus, ses alias : les textes cherchés dans le
// champ libre « state » de Radio Browser pour rattacher une station au lieu,
// ou dans le nom de la station quand ce champ est vide (règle « la région
// d'abord, sinon le nom », décidée le 28/11/2026).
// Ce champ varie (« Lagos », « Lagos State », « Greater Accra », avec ou
// sans accent) : la comparaison ignore majuscules et accents, et un alias
// n'a qu'à être contenu dans le champ (voir station-selection.js). Si le
// rapport d'importation montre beaucoup de « lieu inconnu » pour un pays,
// c'est sans doute qu'un alias manque ici.
//
// Chaque lieu porte aussi sa position (latitude, longitude du centre-ville,
// à deux décimales, source GeoNames : voir la migration 004), que l'import
// écrit en base. Sur ordinateur, elle place l'antenne du lieu sur la carte
// du monde (ELS-80, ADR-0017).
//
// Object.freeze : la liste ne peut pas être modifiée par erreur ailleurs.
export const STARTING_PLACES = Object.freeze([
  {
    name: 'Dakar',
    countryCode: 'SN',
    countryName: 'Sénégal',
    timezone: 'Africa/Dakar',
    latitude: 14.69,
    longitude: -17.44,
    stateAliases: ['Dakar'],
  },
  {
    name: 'Lagos',
    countryCode: 'NG',
    countryName: 'Nigeria',
    timezone: 'Africa/Lagos',
    latitude: 6.45,
    longitude: 3.39,
    stateAliases: ['Lagos'],
  },
  {
    name: 'Accra',
    countryCode: 'GH',
    countryName: 'Ghana',
    timezone: 'Africa/Accra',
    latitude: 5.56,
    longitude: -0.2,
    stateAliases: ['Accra'],
  },
  {
    name: 'Bogotá',
    countryCode: 'CO',
    countryName: 'Colombie',
    timezone: 'America/Bogota',
    latitude: 4.61,
    longitude: -74.08,
    // « Distrito Capital » : nom officiel de la ville-district de Bogotá
    // dans l'annuaire. « Bogota D.C. » est déjà couvert par « Bogota ».
    // Pas « Cundinamarca » : ce département compte bien d'autres villes.
    stateAliases: ['Bogota', 'Distrito Capital'],
  },
  {
    name: 'Istanbul',
    countryCode: 'TR',
    countryName: 'Turquie',
    timezone: 'Europe/Istanbul',
    latitude: 41.01,
    longitude: 28.95,
    stateAliases: ['Istanbul'],
  },
  {
    name: 'Lisbonne',
    countryCode: 'PT',
    countryName: 'Portugal',
    timezone: 'Europe/Lisbon',
    latitude: 38.73,
    longitude: -9.15,
    stateAliases: ['Lisboa', 'Lisbon'],
  },
]);
