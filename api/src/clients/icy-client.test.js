// Rôle : vérifie le lecteur ICY (icy-client.js) sans jamais toucher au
// réseau. La fonction qui ouvre la connexion (https.get) est remplacée par
// un faux : le test décide de ce que « répond » le serveur de flux, y
// compris une panne, une lenteur, une redirection ou un flux sans titre.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { createIcyClient } from './icy-client.js';

// Fabrique un flux ICY : metaint octets d'« audio », un octet de longueur
// (en blocs de 16), puis le bloc de métadonnées complété par des octets nuls.
// Reçoit metaint et le texte du bloc (texte ou octets déjà encodés).
function icyBody(metaint, metadata) {
  const bytes = Buffer.isBuffer(metadata) ? metadata : Buffer.from(metadata, 'utf8');
  const blocks = Math.ceil(bytes.length / 16);
  const block = Buffer.alloc(blocks * 16);
  bytes.copy(block);
  return Buffer.concat([Buffer.alloc(metaint, 0xff), Buffer.from([blocks]), block, Buffer.alloc(64, 0xff)]);
}

// Faux https.get. Reçoit answer(url, request) qui joue le serveur : il émet
// 'response' ou 'error' sur la requête, ou ne fait rien (serveur muet).
// Renvoie { httpGet, calls } : calls note chaque requête ouverte.
function fakeGet(answer) {
  const calls = [];
  const httpGet = (url, options) => {
    const request = new EventEmitter();
    request.destroyed = false;
    request.destroy = () => { request.destroyed = true; };
    calls.push({ url, options, request });
    // Comme une vraie connexion : la réponse arrive plus tard, jamais
    // pendant l'appel à get.
    setImmediate(() => answer(url, request));
    return request;
  };
  return { httpGet, calls };
}

// Fausse réponse du serveur : un flux lisible, avec un code et des en-têtes.
function fakeResponse(statusCode, headers, chunks = []) {
  const response = new PassThrough();
  response.statusCode = statusCode;
  response.headers = headers;
  setImmediate(() => {
    for (const chunk of chunks) response.write(chunk);
  });
  return response;
}

const STREAM_URL = 'https://stream.example/live';

test('lit StreamTitle dans le premier bloc de métadonnées, puis coupe la connexion', async () => {
  const body = icyBody(8, "StreamTitle='Yazoo - Don't go';StreamUrl='';");
  let response;
  const { httpGet, calls } = fakeGet((url, request) => {
    response = fakeResponse(200, { 'icy-metaint': '8' }, [body]);
    request.emit('response', response);
  });
  const client = createIcyClient({ httpGet });

  const title = await client.readStreamTitle(STREAM_URL);

  assert.equal(title, "Yazoo - Don't go");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, STREAM_URL);
  assert.equal(calls[0].options.headers['Icy-MetaData'], '1');
  assert.equal(calls[0].options.headers['User-Agent'], 'Elsewhere/0.1');
  assert.equal(response.destroyed, true);
});

test('le bloc peut arriver en morceaux, coupé n\'importe où', async () => {
  const body = icyBody(10, "StreamTitle='Fela Kuti - Zombie';");
  const pieces = [body.subarray(0, 4), body.subarray(4, 10), body.subarray(10, 11), body.subarray(11, 20), body.subarray(20)];
  const { httpGet } = fakeGet((url, request) => {
    request.emit('response', fakeResponse(200, { 'icy-metaint': '10' }, pieces));
  });

  assert.equal(await createIcyClient({ httpGet }).readStreamTitle(STREAM_URL), 'Fela Kuti - Zombie');
});

test('décode le texte en UTF-8, sinon en latin-1', async () => {
  const utf8 = icyBody(4, "StreamTitle='Angélique Kidjo - Agolo';");
  const latin1 = icyBody(4, Buffer.from("StreamTitle='Café Tacvba - Eres';", 'latin1'));
  for (const [body, expected] of [[utf8, 'Angélique Kidjo - Agolo'], [latin1, 'Café Tacvba - Eres']]) {
    const { httpGet } = fakeGet((url, request) => {
      request.emit('response', fakeResponse(200, { 'icy-metaint': '4' }, [body]));
    });
    assert.equal(await createIcyClient({ httpGet }).readStreamTitle(STREAM_URL), expected);
  }
});

test('suit une redirection vers une adresse HTTPS', async () => {
  const { httpGet, calls } = fakeGet((url, request) => {
    if (url === STREAM_URL) {
      request.emit('response', fakeResponse(302, { location: '/autre' }));
    } else {
      request.emit('response', fakeResponse(200, { 'icy-metaint': '4' }, [icyBody(4, "StreamTitle='A - B';")]));
    }
  });

  assert.equal(await createIcyClient({ httpGet }).readStreamTitle(STREAM_URL), 'A - B');
  assert.deepEqual(calls.map((call) => call.url), [STREAM_URL, 'https://stream.example/autre']);
  assert.equal(calls[0].request.destroyed, true);
});

test('refuse une redirection vers HTTP, et une chaîne de redirections trop longue', async () => {
  const toHttp = fakeGet((url, request) => {
    request.emit('response', fakeResponse(301, { location: 'http://interne.example/' }));
  });
  assert.equal(await createIcyClient({ httpGet: toHttp.httpGet }).readStreamTitle(STREAM_URL), null);
  assert.equal(toHttp.calls.length, 1);

  const loop = fakeGet((url, request) => {
    request.emit('response', fakeResponse(302, { location: STREAM_URL }));
  });
  assert.equal(await createIcyClient({ httpGet: loop.httpGet, maxRedirects: 2 }).readStreamTitle(STREAM_URL), null);
  assert.equal(loop.calls.length, 3);
});

test('pas de titre, sans appel, pour une adresse qui n\'est pas HTTPS ou qui est une liste HLS', async () => {
  const { httpGet, calls } = fakeGet(() => assert.fail('aucun appel attendu'));
  const client = createIcyClient({ httpGet });

  for (const url of ['http://stream.example/live', 'ftp://stream.example/', 'pas une adresse', 'https://stream.example/live.m3u8', 'https://stream.example/live.M3U']) {
    assert.equal(await client.readStreamTitle(url), null, url);
  }
  assert.equal(calls.length, 0);
});

test('pas de titre pour un flux HLS, OGG, sans icy-metaint ou en erreur HTTP', async () => {
  const answers = [
    fakeResponse(200, { 'content-type': 'application/vnd.apple.mpegurl', 'icy-metaint': '4' }),
    fakeResponse(200, { 'content-type': 'audio/ogg', 'icy-metaint': '4' }),
    fakeResponse(200, { 'content-type': 'audio/mpeg' }),
    fakeResponse(200, { 'icy-metaint': 'abc' }),
    fakeResponse(200, { 'icy-metaint': '0' }),
    fakeResponse(404, {}),
  ];
  for (const answer of answers) {
    const { httpGet } = fakeGet((url, request) => request.emit('response', answer));
    assert.equal(await createIcyClient({ httpGet }).readStreamTitle(STREAM_URL), null);
    assert.equal(answer.destroyed, true);
  }
});

test('pas de titre pour un premier bloc vide ou sans StreamTitle', async () => {
  const emptyBlock = Buffer.concat([Buffer.alloc(4), Buffer.from([0]), Buffer.alloc(32, 0xff)]);
  const bodies = [emptyBlock, icyBody(4, "StreamUrl='https://x';"), icyBody(4, "StreamTitle='';")];
  for (const body of bodies) {
    const { httpGet } = fakeGet((url, request) => {
      request.emit('response', fakeResponse(200, { 'icy-metaint': '4' }, [body]));
    });
    assert.equal(await createIcyClient({ httpGet }).readStreamTitle(STREAM_URL), null);
  }
});

test('pas de titre si le flux s\'arrête avant le bloc, ou si la connexion échoue', async () => {
  const ended = fakeGet((url, request) => {
    const response = fakeResponse(200, { 'icy-metaint': '100' }, [Buffer.alloc(10)]);
    request.emit('response', response);
    setImmediate(() => response.end());
  });
  assert.equal(await createIcyClient({ httpGet: ended.httpGet }).readStreamTitle(STREAM_URL), null);

  const failed = fakeGet((url, request) => request.emit('error', new Error('ECONNREFUSED')));
  assert.equal(await createIcyClient({ httpGet: failed.httpGet }).readStreamTitle(STREAM_URL), null);

  const throwing = () => { throw new Error('adresse refusée'); };
  assert.equal(await createIcyClient({ httpGet: throwing }).readStreamTitle(STREAM_URL), null);
});

test('un serveur muet ou trop lent : pas de titre après le délai, connexion coupée', async () => {
  const silent = fakeGet(() => {});
  const startedAt = Date.now();
  assert.equal(await createIcyClient({ httpGet: silent.httpGet, timeoutMs: 30 }).readStreamTitle(STREAM_URL), null);
  assert.ok(Date.now() - startedAt < 1000);
  assert.equal(silent.calls[0].request.destroyed, true);

  // En-têtes reçus, mais l'audio n'arrive jamais.
  let response;
  const slow = fakeGet((url, request) => {
    response = fakeResponse(200, { 'icy-metaint': '16000' }, [Buffer.alloc(100)]);
    request.emit('response', response);
  });
  assert.equal(await createIcyClient({ httpGet: slow.httpGet, timeoutMs: 30 }).readStreamTitle(STREAM_URL), null);
  assert.equal(response.destroyed, true);
});

test('le nombre d\'octets lus est borné : un icy-metaint trop grand est refusé d\'emblée', async () => {
  let response;
  const { httpGet } = fakeGet((url, request) => {
    response = fakeResponse(200, { 'icy-metaint': '1000000' }, [Buffer.alloc(10)]);
    request.emit('response', response);
  });

  assert.equal(await createIcyClient({ httpGet, maxBytes: 64 * 1024 }).readStreamTitle(STREAM_URL), null);
  assert.equal(response.destroyed, true);
});
