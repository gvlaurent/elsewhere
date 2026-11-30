// Rôle : diagnostic temporaire des relais de Render (ELS-93, ADR-0025).
// Branché par app.js seulement quand LOG_PROXY_HOPS=true. Il note dans le
// journal combien d'adresses l'en-tête X-Forwarded-For contient en
// arrivant à l'API : sur une demande où le client n'écrit pas cet en-tête,
// c'est le nombre de relais à régler dans TRUST_PROXY_HOPS.
//
// On compte les entrées de l'en-tête plutôt que req.ips : req.ips ne garde
// que les adresses des relais déjà crus, il dépend donc du réglage qu'on
// cherche à mesurer.
//
// Sécurité, données personnelles : seul le nombre est noté, jamais une
// adresse IP. Chaque nombre n'est noté qu'une fois : le journal ne grossit
// pas avec le trafic.

// Au-delà, on arrête de noter : un client qui enverrait des en-têtes de
// toutes les longueurs ne peut pas remplir le journal.
const MAX_DISTINCT_COUNTS = 10;

// Fabrique le middleware. Ne reçoit rien ; renvoie un middleware Express
// qui note puis laisse passer chaque demande. Chaque appel a sa propre
// mémoire des nombres déjà notés.
export function createLogProxyHops() {
  const seenCounts = new Set();

  return (req, res, next) => {
    const header = req.get('x-forwarded-for');
    const count = header ? header.split(',').filter((entry) => entry.trim() !== '').length : 0;
    if (!seenCounts.has(count) && seenCounts.size < MAX_DISTINCT_COUNTS) {
      seenCounts.add(count);
      console.info(`[relais] X-Forwarded-For : ${count} adresse(s) reçue(s) par l'API`);
    }
    next();
  };
}
