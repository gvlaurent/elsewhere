// Rôle : couche « routes » du passeport (F6, ELS-20). Associe chaque
// adresse sous /api/passport à son contrôleur, et branche avant lui les
// middlewares : connexion requise (401), puis validation du code de pays
// (400). Routes en lecture seule : supprimer un moment reste
// DELETE /api/moments/:id (ADR-0012).
import { Router } from 'express';
import { z } from '../config/zod.js';
import { validate } from '../middlewares/validate.js';
import { requireAuth } from '../middlewares/require-auth.js';
import { showCountry, showPassport } from '../controllers/passport-controller.js';

// Un code de pays ISO à deux lettres (« NG »), comme la colonne
// moments.country_code. Accepté en minuscules dans l'adresse (« ng »),
// puis mis en majuscules : c'est la forme rangée en base. Tout autre texte
// est refusé (400) avant d'atteindre le service.
const countryParams = z.object({
  countryCode: z
    .string()
    .regex(/^[A-Za-z]{2}$/, 'Code de pays attendu : deux lettres')
    .transform((code) => code.toUpperCase()),
});

// Fabrique le routeur du passeport. Ne reçoit rien ; renvoie un routeur
// Express. requireAuth est branché sur tout le routeur : le passeport est
// privé, aucune de ses routes n'est accessible sans session.
export function createPassportRoutes() {
  const router = Router();

  router.use(requireAuth);
  router.get('/', showPassport);
  router.get('/:countryCode', validate({ params: countryParams }), showCountry);

  return router;
}
