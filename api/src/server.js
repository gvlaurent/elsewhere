// Rôle : point d'entrée de l'API. Crée le pool de connexions à la base,
// fabrique l'application avec lui et la met à l'écoute d'un port réseau.
// C'est le seul fichier lancé par « npm start ».
import { createApp } from './app.js';
import { createPool } from './db/pool.js';
import { warmUpDatabase } from './db/warm-up.js';

const port = process.env.PORT ?? 3000;
const db = createPool();
const app = createApp({ db });

// Asynchrone, volontairement sans await (ELS-119) : la connexion à la base
// s'ouvre pendant que le serveur se met à l'écoute, au lieu de la faire
// payer au premier visiteur. warmUpDatabase ne rejette jamais : une base
// absente donne un avertissement, pas un arrêt du serveur.
warmUpDatabase(db);

app.listen(port, () => {
  console.log(`API Elsewhere à l'écoute sur http://localhost:${port}`);
});
