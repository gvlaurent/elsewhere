// Rôle : outil partagé par les tests qui touchent la base. N'est jamais
// chargé par l'application. Chaque test obtient son propre
// schéma PostgreSQL jetable (un espace de noms séparé, comme un dossier) :
// les migrations y créent les 9 tables, le test y écrit ce qu'il veut, puis
// le schéma est effacé. Les vraies tables de Supabase ne sont jamais touchées.
// Son nom évite le motif « test-*.js » que node --test exécuterait.
//
// Le relais de Supabase n'accepte que 15 connexions à la fois, partagées
// entre l'API en ligne et les commandes à la main (ELS-94) ; la CI a sa
// propre base PostgreSQL depuis ELS-117 (ADR-0028), le même outil y sert. Chaque
// schéma jetable n'utilise donc qu'une connexion, et npm test borne le
// nombre de fichiers lancés à la fois (--test-concurrency dans
// package.json) : autant de connexions au plus (calcul dans l'ADR-0024).
import { randomBytes } from 'node:crypto';
import { createPool } from './pool.js';
import { runMigrations } from './migrate.js';

// Nombre de connexions de chaque schéma jetable. Une seule suffit : les
// requêtes d'un test passent l'une après l'autre dans la file de pg, et
// aucun code ne garde une connexion (transaction) en en demandant une autre.
export const TEST_POOL_SIZE = 1;

// Options à passer à chaque test qui touche la base :
// test('…', requiresDatabase, async (t) => { … }).
// Sans DATABASE_URL (par exemple sur un poste sans api/.env),
// node --test saute ces tests et affiche la raison, au lieu d'échouer.
export const requiresDatabase = {
  skip: process.env.DATABASE_URL
    ? false
    : 'DATABASE_URL absente : tests de base sautés (voir api/.env.example)',
};

// Option de runMigrations qui coupe ses messages, pour garder la sortie
// des tests lisible.
export const withoutLogs = { log: () => {} };

// Traduit le refus du relais de Supabase quand ses 15 connexions sont
// prises. Reçoit l'erreur de connexion ; renvoie une erreur dont la phrase
// dit que la cause est la limite et non le code (l'erreur d'origine reste
// dans cause), ou l'erreur reçue telle quelle si c'en est une autre.
export function explainConnectionLimit(error) {
  // Le relais n'envoie pas de code SQL propre : seul le texte le reconnaît.
  if (!String(error?.message).includes('EMAXCONNSESSION')) return error;
  return new Error(
    'Base de test indisponible : la limite de 15 connexions de Supabase est atteinte (EMAXCONNSESSION), par d’autres CI, l’API en ligne ou une commande à la main ; ce n’est pas le code, relancez plus tard (ADR-0024).',
    { cause: error },
  );
}

// Remplace pool.connect pour que chaque connexion soit sûre avant de
// servir. Reçoit le pool et le nom du schéma jetable ; modifie le pool sur
// place et le renvoie. Deux garanties :
// - toute nouvelle connexion reçoit SET search_path vers le schéma jetable
//   avant sa première requête ; si ce SET échoue, la connexion est détruite
//   et l'erreur remonte au test, au lieu de laisser partir une requête qui
//   viserait le schéma public, celui des vraies tables ;
// - une connexion refusée par Supabase passe par explainConnectionLimit.
// Pourquoi à chaque connexion et pas une fois : pg ferme la connexion après
// chaque requête en erreur (et les tests en provoquent exprès), puis en
// rouvre une à la requête suivante, en plein test.
// Contournement : pg n'offre pas de crochet « préparer une connexion » qui
// puisse la refuser (l'événement 'connect' ne peut rien bloquer). On
// remplace donc pool.connect, par lequel passent pool.query (avec un rappel)
// et withTransaction (sans rappel, promesse).
export function prepareConnections(pool, schema) {
  const connect = pool.connect.bind(pool);
  // WeakSet : les connexions déjà réglées, oubliées avec elles.
  const ready = new WeakSet();

  async function connectToSchema() {
    let client;
    try {
      client = await connect();
    } catch (error) {
      throw explainConnectionLimit(error);
    }
    if (ready.has(client)) return client;
    try {
      // Le nom vient de startTestDatabase (lettres et chiffres) : le coller
      // dans le SQL est sans danger.
      await client.query(`SET search_path TO ${schema}, public`);
    } catch (error) {
      // release(error) : pg détruit la connexion au lieu de la rendre.
      client.release(error);
      throw new Error(`Connexion refusée : impossible de diriger les requêtes vers le schéma jetable ${schema}.`, {
        cause: error,
      });
    }
    ready.add(client);
    return client;
  }

  pool.connect = (callback) => {
    if (!callback) return connectToSchema();
    // Format de rappel de pg : (erreur, connexion, fonction pour la rendre).
    connectToSchema().then(
      (client) => callback(undefined, client, client.release),
      (error) => callback(error),
    );
  };
  return pool;
}

// Crée un schéma jetable, y applique toutes les migrations et programme son
// effacement à la fin du test. Reçoit le contexte du test (t). Renvoie un
// pool d'une seule connexion dont chaque requête vise ce schéma.
export async function startTestDatabase(t) {
  // Nom tiré au hasard (lettres et chiffres seulement) : deux lancements en
  // parallèle ne se marchent pas dessus. Il est collé dans le SQL plus bas,
  // ce qui est sans danger parce qu'on le fabrique nous-mêmes.
  const schema = `test_${randomBytes(6).toString('hex')}`;

  // idleTimeoutMillis 0 : une connexion inactive n'est jamais refermée en
  // cours de test, donc jamais rouverte pour rien.
  // Chaque connexion règle son chemin de recherche (prepareConnections) :
  // une table écrite sans préfixe (« users ») sera cherchée et créée dans
  // le schéma jetable. 'public' reste derrière pour les fonctions communes.
  const pool = prepareConnections(createPool({ max: TEST_POOL_SIZE, idleTimeoutMillis: 0 }), schema);

  await pool.query(`CREATE SCHEMA ${schema}`);

  // Enregistré avant les migrations : même si elles échouent, le schéma est
  // effacé et le pool fermé, pour ne laisser aucun déchet dans Supabase.
  t.after(async () => {
    try {
      await pool.query(`DROP SCHEMA ${schema} CASCADE`);
    } finally {
      // finally : la connexion est rendue à Supabase même si l'effacement
      // échoue (réseau coupé…), au lieu de rester prise jusqu'à la fin du fichier.
      await pool.end();
    }
  });

  await runMigrations(pool, withoutLogs);
  return pool;
}
