// Rôle : couche « services » du passeport (F6, ELS-20). Porte les règles :
// - le passeport est celui du membre connecté, jamais d'un autre ;
// - un pays sans moment du membre reçoit un 404, le même pour un pays
//   inconnu et pour le pays où seul un autre membre a gardé des moments
//   (ADR-0012, dans la lignée de l'ADR-0009) ;
// - le nom affiché d'un pays est celui de son moment le plus récent.
// Ne connaît pas HTTP : il reçoit l'identifiant du membre (que le
// contrôleur lit dans req.user) et lance des HttpError que la gestion
// d'erreurs centrale traduit en réponse.
//
// Chaque fonction reçoit en premier « db », le pool, et en dernier un
// objet facultatif { repositories } : l'application utilise les vrais
// repositories, un test passe des faux pour vérifier les règles sans base.
import { HttpError } from '../errors/http-error.js';
import { listCountriesOfUser, listMomentsOfUserInCountry } from '../repositories/passport-repository.js';

const defaultRepositories = { listCountriesOfUser, listMomentsOfUserInCountry };

// Renvoie le passeport d'un membre. Reçoit db et l'identifiant du membre.
// Renvoie [{ countryCode, countryName, momentCount, lastKeptAt,
// lastLocalTime }], du pays le plus récemment visité au plus ancien ; vide
// s'il n'a rien gardé.
export async function getPassport(db, userId, { repositories = defaultRepositories } = {}) {
  return repositories.listCountriesOfUser(db, userId);
}

// Renvoie un pays du passeport et ses moments. Reçoit db, l'identifiant du
// membre et le code du pays (deux lettres majuscules). Renvoie
// { country: { countryCode, countryName }, moments }, moments du plus
// récent au plus ancien. Lève une HttpError 404 si le membre n'a aucun
// moment dans ce pays.
export async function getCountryMoments(db, userId, countryCode, { repositories = defaultRepositories } = {}) {
  const moments = await repositories.listMomentsOfUserInCountry(db, { userId, countryCode });
  // Aucun moment : pays inconnu, pays jamais visité, ou visité seulement
  // par un autre membre. La même réponse pour les trois, pour ne rien
  // révéler du passeport des autres.
  if (moments.length === 0) throw new HttpError(404, 'Pays absent de votre passeport');

  // Les moments sont triés du plus récent au plus ancien : le premier porte
  // le nom de pays le plus récent, comme dans la liste des pays.
  const [latest] = moments;
  return {
    country: { countryCode: latest.countryCode, countryName: latest.countryName },
    moments,
  };
}
