// Rôle : outil partagé par les tests qui touchent la base. N'est jamais
// chargé par l'application. Chaque fichier de test obtient son propre
// schéma PostgreSQL jetable (un espace de noms séparé, comme un dossier) :
// les migrations y créent les 9 tables, le test y écrit ce qu'il veut, puis
// le schéma est effacé. Les vraies tables de Supabase ne sont jamais touchées.
// Son nom évite le motif « test-*.js » que node --test exécuterait.
//
// Le relais de Supabase n'accepte que 15 connexions à la fois, partagées
// entre les CI, l'API en ligne et les commandes à la main (ELS-94). Chaque
// schéma jetable n'utilise donc qu'une connexion, et npm test ne lance que
// 3 fichiers à la fois : 3 connexions au plus (calcul dans l'ADR-0024).
import { randomBytes } from 'node:crypto';
import { createPool } from './pool.js';
import { runMigrations } from './migrate.js';

// Nombre de connexions de chaque schéma jetable. Une seule suffit : les
// requêtes d'un test passent l'une après l'autre dans la file de pg, et
// aucun code ne garde une connexion (transaction) en en demandant une autre.
export const TEST_POOL_SIZE = 1;

// Options à passer à chaque test qui touche la base :
// test('…', requiresDatabase, async (t) => { … }).
// Sans DATABASE_URL (par exemple dans l'intégration continue sans secret),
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

// Fait passer par explainConnectionLimit toute erreur d'ouverture de
// connexion du pool. Reçoit le pool ; le modifie sur place et le renvoie.
// Pourquoi toutes : pg ferme la connexion après chaque requête en erreur
// (et les tests en provoquent exprès), puis en rouvre une à la requête
// suivante. La limite peut donc frapper en plein test, pas seulement au début.
// pool.query passe par pool.connect(callback) ; un test qui emprunte une
// connexion lui-même (withTransaction) l'appelle sans callback (promesse).
export function explainConnectionErrors(pool) {
  const connect = pool.connect.bind(pool);
  pool.connect = (callback) => {
    if (!callback) return connect().catch((error) => Promise.reject(explainConnectionLimit(error)));
    return connect((error, ...rest) => callback(error && explainConnectionLimit(error), ...rest));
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
  const pool = explainConnectionErrors(createPool({ max: TEST_POOL_SIZE, idleTimeoutMillis: 0 }));
  // À chaque nouvelle connexion du pool, on règle le chemin de recherche :
  // une table écrite sans préfixe (« users ») sera cherchée et créée dans
  // le schéma jetable. 'public' reste derrière pour les fonctions communes.
  // Asynchrone sans await : pg met les requêtes d'une connexion en file, donc
  // ce SET passe forcément avant la première requête du test.
  pool.on('connect', (client) => {
    client.query(`SET search_path TO ${schema}, public`);
  });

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
