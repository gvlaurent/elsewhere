// Rôle : diagnostic temporaire des relais de Render (ELS-93, ADR-0025).
// Branché par app.js seulement quand LOG_PROXY_HOPS=true. Il note dans le
// journal combien d'adresses l'en-tête X-Forwarded-For contient en
// arrivant à l'API : sur une demande où le client n'écrit pas cet en-tête,
// c'est le nombre de relais à régler dans TRUST_PROXY_HOPS. Le déroulé de
// la mesure est dans docs/mise-en-production.md, section 7.
//
// Seules les demandes marquées d'un repère ?relais=<étiquette> sont notées
// (par exemple ?relais=site, puis ?relais=direct) : le contrôle de santé de
// Render et les vrais visiteurs n'en ont pas, et chaque ligne dit de quel
// chemin elle vient.
//
// On compte les entrées de l'en-tête plutôt que req.ips : req.ips ne garde
// que les adresses des relais déjà crus, il dépend donc du réglage qu'on
// cherche à mesurer.
//
// Sécurité, données personnelles : seuls l'étiquette et le nombre sont
// notés, jamais une adresse IP.

// Lignes notées au plus, en tout : n'importe qui peut ajouter le repère à
// une adresse, il ne doit pas pouvoir remplir le journal.
export const MAX_LOGGED_LINES = 20;

// L'étiquette : des lettres minuscules seulement, 12 au plus. Sécurité :
// elle est recopiée dans le journal ; ainsi elle ne peut y écrire ni
// retour à la ligne, ni fausse ligne, ni adresse.
const LABEL = /^[a-z]{1,12}$/;

// Fabrique le middleware. Ne reçoit rien ; renvoie un middleware Express
// qui note les demandes marquées puis laisse passer toutes les demandes.
// Chaque appel a son propre compte de lignes.
export function createLogProxyHops() {
  let loggedLines = 0;

  return (req, res, next) => {
    // Un repère répété (?relais=a&relais=b) arrive en tableau : refusé,
    // comme toute valeur qui n'est pas une étiquette valide.
    const label = req.query.relais;
    if (typeof label === 'string' && LABEL.test(label) && loggedLines < MAX_LOGGED_LINES) {
      loggedLines += 1;
      const header = req.get('x-forwarded-for');
      const count = header ? header.split(',').filter((entry) => entry.trim() !== '').length : 0;
      console.info(`[relais] ${label} : X-Forwarded-For contient ${count} adresse(s)`);
    }
    next();
  };
}
