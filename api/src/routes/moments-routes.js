// Rôle : couche « routes » des moments (F5, F6). Associe chaque adresse
// sous /api/moments à son contrôleur, et branche avant lui les
// middlewares : connexion requise (401), puis validation des entrées (400).
// Les droits (« ce moment est-il à toi ? ») sont vérifiés plus loin, dans
// le service.
import { Router } from 'express';
import { z, pathId } from '../config/zod.js';
import { themeSlugSchema } from '../config/themes.js';
import { validate } from '../middlewares/validate.js';
import { requireAuth } from '../middlewares/require-auth.js';
import { create, list, remove } from '../controllers/moments-controller.js';

// Un identifiant de la base : entier positif, au plus 2 147 483 647, le
// plus grand « integer » de PostgreSQL. Au-delà, la base lèverait une
// erreur (500) au lieu d'un simple « introuvable » : on refuse dès l'entrée.
const databaseId = z.number().int().positive().max(2_147_483_647);

// Le navigateur envoie la station, le thème d'entrée et le titre qu'il
// affichait. Les copies, l'heure et le titre gardé sont calculés par le
// serveur : seenTitle sert seulement à vérifier que le titre frais lu par
// le serveur est bien celui que l'auditeur voyait (ADR-0011). Tout autre
// champ (un trackTitle inventé) est retiré par la validation. Exporté pour
// que openapi.test.js vérifie les exemples de api/openapi.yaml (ELS-29).
export const keepBody = z.object({
  stationId: databaseId,
  // Facultatif : absent ou null quand l'auditeur est entré par un lieu.
  themeSlug: themeSlugSchema.nullish(),
  // Facultatif : absent ou null quand l'écran affichait « titre
  // indisponible ». Borné pour qu'un texte énorme ne soit pas comparé.
  seenTitle: z.string().max(500).nullish(),
});

// L'identifiant du moment dans l'adresse : chiffres seulement, entier
// positif (pathId, la même règle que pour les lieux et les stations, voir
// config/zod.js). « 1.0 », « 0x10 » ou « abc » repartent en 400.
const momentParams = z.object({ id: pathId });

// Fabrique le routeur des moments. Ne reçoit rien ; renvoie un routeur
// Express. requireAuth est branché sur tout le routeur : aucune route des
// moments n'est accessible sans session.
export function createMomentsRoutes() {
  const router = Router();

  router.use(requireAuth);
  router.post('/', validate({ body: keepBody }), create);
  router.get('/', list);
  router.delete('/:id', validate({ params: momentParams }), remove);

  return router;
}
