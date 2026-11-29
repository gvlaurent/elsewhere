// Rôle : règle métier « jamais de faux titre », à l'écriture (ELS-71).
// Reçoit le texte brut que le flux d'une station annonce (StreamTitle des
// métadonnées ICY) et décide s'il s'agit vraiment d'un « Artiste – Titre ».
// Module pur : ni base, ni réseau, ni HTTP ; il se teste seul.
//
// Pourquoi une règle stricte : le test d'ELS-5 a montré que la règle simple
// (« deux parties séparées par un tiret ») laisse passer 29 % de faux titres
// (numéros internes, noms d'émission, slogans, playlists). Ici, dans le
// doute, on refuse : un titre manqué vaut mieux qu'un faux titre (ADR-0010).
//
// La deuxième barrière, la règle des 5 minutes, est ailleurs : fresh-title.js.

// Longueur maximale d'un titre accepté, une fois nettoyé. Au-delà, c'est
// presque toujours un texte libre (description d'émission, titre de vidéo).
const MAX_TITLE_LENGTH = 200;

// Mots d'antenne : leur présence (mot entier, sans tenir compte des
// majuscules ni des accents) dans l'une des deux parties signale un nom de
// station, d'émission, de playlist ou une annonce, pas un morceau. Prix
// accepté : un vrai morceau qui contient l'un d'eux (« Radio Ga Ga ») est
// refusé lui aussi.
const ANTENNA_WORDS = new Set([
  'radio', 'webradio', 'fm', 'station', 'show', 'emission', 'programme', 'program',
  'programa', 'podcast', 'episode', 'jingle', 'publicite', 'advert', 'advertisement',
  'news', 'info', 'infos', 'playlist', 'jukebox', 'compilation', 'nonstop', 'songs',
  'bloco',
]);

// Valeurs de remplissage que certains serveurs envoient quand ils n'ont
// rien : refusées quand elles forment une partie entière.
const PLACEHOLDERS = new Set([
  'unknown', 'unknown artist', 'untitled', 'artist', 'title', 'track', 'n/a', 'null',
  'undefined', 'inconnu', 'artiste', 'titre', 'sans titre', 'desconocido',
]);

// Préfixes d'annonce placés devant le titre (« Now On Air:Hozier - … ») :
// retirés seulement s'ils sont suivis de deux-points.
const ANNOUNCE_PREFIX = /^(?:now\s+on\s+air|now\s+playing|on\s+air|playing|en\s+cours|en\s+direct|now)\s*:\s*/i;

// Séparateur artiste / titre : un tiret simple, moyen ou long, entouré
// d'espaces. Un tiret collé aux mots (« Groove-Love ») ne sépare pas : il
// existe dans les noms (« Wee-Jay »), on ne peut pas savoir où couper.
const SEPARATOR = /\s+[-–—]\s+/;

// Indices d'un texte qui n'est pas un morceau : adresse web, nom de
// fichier audio, nom de compte (« onetv_ng », « @radiox »).
const NOT_A_TRACK = [
  /:\/\/|www\./i,
  /\.(?:mp3|m4a|aac|ogg|opus|wav|flac|mp4)\b/i,
  /[_@]/,
];

// Décode les entités HTML que certains serveurs laissent dans le texte
// (« &#8211; » pour « – », « &amp; » pour « & »). Reçoit un texte ; renvoie
// le texte décodé. Un seul passage : « &amp;#8211; » devient « &#8211; »,
// pas « – », comme dans un navigateur.
function decodeHtmlEntities(text) {
  const named = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
  return text.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (entity, body) => {
    if (body[0] !== '#') return named[body.toLowerCase()] ?? entity;
    const codePoint = body[1].toLowerCase() === 'x'
      ? Number.parseInt(body.slice(2), 16)
      : Number.parseInt(body.slice(1), 10);
    // Un numéro hors de l'Unicode ferait lever String.fromCodePoint : on
    // laisse alors l'entité telle quelle (et le texte sera sans doute refusé).
    return codePoint > 0 && codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : entity;
  });
}

// Met un texte sous une forme comparable : minuscules, sans accents,
// espaces resserrés. Reçoit un texte ; renvoie sa forme comparable.
function comparable(text) {
  // normalize('NFD') sépare la lettre de son accent, que \p{M} retire.
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim();
}

// Dit si une partie (l'artiste ou le titre) est acceptable. Reçoit le texte
// de la partie ; renvoie true ou false.
function isAcceptablePart(part) {
  // Au moins une lettre, de n'importe quelle écriture : « 23087 » est un
  // numéro interne, « 周传雄 » est un nom.
  if (!/\p{L}/u.test(part)) return false;
  const words = comparable(part).match(/[\p{L}\p{N}]+/gu) ?? [];
  if (words.some((word) => ANTENNA_WORDS.has(word))) return false;
  return !PLACEHOLDERS.has(comparable(part));
}

// Classe le texte annoncé par le flux. Reçoit le texte brut de StreamTitle
// (déjà décodé en caractères par le client ICY) et le nom de la station.
// Renvoie le titre propre « Artiste – Titre » (tiret moyen), ou null si le
// texte n'est pas sûrement un morceau. Ne lève jamais d'erreur.
export function classifyTitle(rawText, stationName) {
  if (typeof rawText !== 'string') return null;

  let text = decodeHtmlEntities(rawText);
  // Caractères de contrôle (octet nul, retour à la ligne…) : flux mal
  // formé ou texte binaire, on ne s'y fie pas.
  if (/\p{Cc}/u.test(text)) return null;
  text = text
    .replace(/\s+/g, ' ')
    // Tirets et espaces en trop aux deux bouts (« - Sonny & The Sunsets - … »).
    .replace(/^[\s\-–—]+|[\s\-–—]+$/g, '')
    .replace(ANNOUNCE_PREFIX, '');

  if (text === '' || text.length > MAX_TITLE_LENGTH) return null;
  if (typeof stationName === 'string' && comparable(text) === comparable(stationName)) return null;
  if (NOT_A_TRACK.some((pattern) => pattern.test(text))) return null;

  // Exactement deux parties : « SPRINGBOK (511) - MONDAY - WEDNESDAY » en
  // a trois, on ne sait pas laquelle est l'artiste. « Titre / Artiste »
  // n'est pas accepté non plus : l'ordre varie selon les stations.
  const parts = text.split(SEPARATOR);
  if (parts.length !== 2) return null;
  const [artist, title] = parts.map((part) => part.trim());
  if (!isAcceptablePart(artist) || !isAcceptablePart(title)) return null;

  return `${artist} – ${title}`;
}
