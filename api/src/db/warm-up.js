// Rôle : ouvre une première connexion à la base dès le démarrage du serveur
// (ELS-119), pour que le premier visiteur ne paie pas cette ouverture.
// Ouvrir une connexion vers Supabase coûte cher (réseau, chiffrement, mot de
// passe) ; la mesure du ticket montre que le premier GET /api/places la
// payait. server.js l'appelle juste avant la mise à l'écoute, sans
// l'attendre.

// Envoie une requête légère (SELECT 1) pour ouvrir une connexion du pool.
// Reçoit db (le pool) et, en option, logger ({ info, warn }, la console par
// défaut ; les tests passent un faux journal). Renvoie une promesse qui ne
// rejette jamais : si la base est absente ou lente, on écrit un
// avertissement et le serveur continue ; la vraie erreur se verra, et sera
// gérée, à la première demande qui touche la base.
export async function warmUpDatabase(db, logger = console) {
  const startedAt = Date.now();
  try {
    // SQL : une requête constante, sans paramètre ni table.
    await db.query('SELECT 1');
    logger.info(`Base prête en ${Date.now() - startedAt} ms`);
  } catch (error) {
    logger.warn(`Base injoignable au démarrage (le serveur continue) : ${error.message}`);
  }
}
