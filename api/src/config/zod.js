// Rôle : point d'entrée unique de Zod dans l'API. Règle une fois pour toutes
// la langue des messages d'erreur (français), puis partage z. Tout fichier
// qui décrit des données importe z d'ici, jamais directement de 'zod' : les
// messages sont ainsi en français quel que soit l'ordre de chargement.
import { z } from 'zod';

z.config(z.locales.fr());

export { z };

// Plus grand nombre du type integer de PostgreSQL : un identifiant plus
// grand ferait lever une erreur à la base (500) au lieu d'un simple 400.
const PG_INTEGER_MAX = 2_147_483_647;

// Schéma d'un identifiant reçu dans l'adresse (/api/places/:id/…,
// /api/stations/:id/…, /api/moments/:id), partagé par les routes. Il
// arrive en texte : on exige d'abord des chiffres seulement (une simple
// conversion en nombre accepterait aussi « 1e3 », « 0x10 » ou « 1 » précédé
// d'une espace), puis on le convertit et on exige un entier positif qui
// tient dans un integer.
// « abc », « 0 » ou « 1.5 » repartent en 400 avant d'atteindre la base.
export const pathId = z
  .string()
  .regex(/^\d+$/, { error: 'Identifiant invalide : des chiffres seulement' })
  .transform(Number)
  .pipe(z.number().int().positive().max(PG_INTEGER_MAX));
