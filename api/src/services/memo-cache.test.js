// Rôle : vérifie la mémoire courte du serveur (memo-cache.js, ELS-119,
// ADR-0029) sans base ni attente réelle : la lecture est une fonction
// simulée qui compte ses appels, et l'horloge est un compteur avancé à la
// main.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MEMO_TTL_MS, NO_MEMO_CACHE, createMemoCache } from './memo-cache.js';

// Fabrique une fausse horloge. Ne reçoit rien ; renvoie { now, advance } :
// now() donne l'instant simulé en millisecondes, advance(ms) le fait avancer.
function fakeClock() {
  let current = 1_000_000;
  return { now: () => current, advance: (milliseconds) => { current += milliseconds; } };
}

// Fabrique une lecture simulée qui compte ses appels. Reçoit, en option,
// les valeurs à renvoyer l'une après l'autre ; renvoie la fonction, dont
// calls donne le nombre d'appels.
function countedLoad(values = ['lieux']) {
  const load = async () => {
    load.calls += 1;
    return values[Math.min(load.calls - 1, values.length - 1)];
  };
  load.calls = 0;
  return load;
}

test('la durée de la mémoire est de 5 minutes', () => {
  assert.equal(MEMO_TTL_MS, 5 * 60 * 1000);
});

test('deux demandes à quelques minutes d’écart ne lisent la base qu’une fois', async () => {
  const clock = fakeClock();
  const memo = createMemoCache({ now: clock.now });
  const load = countedLoad();

  assert.equal(await memo.remember('places', load), 'lieux');
  clock.advance(4 * 60 * 1000);
  assert.equal(await memo.remember('places', load), 'lieux');

  assert.equal(load.calls, 1);
});

test('la mémoire expire seule : passé 5 minutes, on relit la base', async () => {
  const clock = fakeClock();
  const memo = createMemoCache({ now: clock.now });
  const load = countedLoad(['avant', 'après']);

  assert.equal(await memo.remember('places', load), 'avant');
  clock.advance(MEMO_TTL_MS - 1);
  assert.equal(await memo.remember('places', load), 'avant');
  clock.advance(1);
  assert.equal(await memo.remember('places', load), 'après');

  assert.equal(load.calls, 2);
});

test('une erreur de la base n’est jamais gardée : l’appel suivant réessaie', async () => {
  const memo = createMemoCache({ now: fakeClock().now });
  let calls = 0;
  const load = async () => {
    calls += 1;
    if (calls === 1) throw new Error('base injoignable');
    return 'lieux';
  };

  await assert.rejects(memo.remember('places', load), /base injoignable/);
  assert.equal(await memo.remember('places', load), 'lieux');

  assert.equal(calls, 2);
});

test('deux demandes simultanées, mémoire vide : une seule lecture, la même réponse pour les deux', async () => {
  const memo = createMemoCache({ now: fakeClock().now });
  let release;
  let calls = 0;
  const load = () => {
    calls += 1;
    return new Promise((resolve) => { release = resolve; });
  };

  const first = memo.remember('places', load);
  const second = memo.remember('places', load);
  release('lieux');

  assert.deepEqual(await Promise.all([first, second]), ['lieux', 'lieux']);
  assert.equal(calls, 1);
});

test('deux demandes simultanées en erreur : une seule lecture, l’erreur pour les deux, puis un nouvel essai', async () => {
  const memo = createMemoCache({ now: fakeClock().now });
  let fail;
  let calls = 0;
  const failing = () => {
    calls += 1;
    return new Promise((resolve, reject) => { fail = reject; });
  };

  const first = memo.remember('places', failing);
  const second = memo.remember('places', failing);
  fail(new Error('panne'));

  await assert.rejects(first, /panne/);
  await assert.rejects(second, /panne/);
  assert.equal(calls, 1);
  assert.equal(await memo.remember('places', async () => 'lieux'), 'lieux');
});

test('chaque clé a sa propre mémoire (un thème ne reçoit jamais les lieux d’un autre)', async () => {
  const memo = createMemoCache({ now: fakeClock().now });
  const all = countedLoad(['tous']);
  const jazz = countedLoad(['jazz']);

  assert.equal(await memo.remember('places:', all), 'tous');
  assert.equal(await memo.remember('places:jazz', jazz), 'jazz');
  assert.equal(await memo.remember('places:', all), 'tous');
  assert.equal(await memo.remember('places:jazz', jazz), 'jazz');

  assert.equal(all.calls, 1);
  assert.equal(jazz.calls, 1);
});

test('une lecture ordinaire (non async) qui lève tout de suite : remember rejette, sans rien garder', async () => {
  const memo = createMemoCache({ now: fakeClock().now });
  const throwsNow = () => { throw new Error('lecture impossible'); };

  await assert.rejects(memo.remember('places:', throwsNow), /lecture impossible/);
  assert.equal(await memo.remember('places:', async () => 'lieux'), 'lieux');
});

test('size() donne le nombre de réponses gardées ; une erreur n’en ajoute aucune', async () => {
  const memo = createMemoCache({ now: fakeClock().now });
  assert.equal(memo.size(), 0);

  await memo.remember('places:', async () => 'tous');
  await assert.rejects(memo.remember('places:polka', async () => { throw new Error('inconnu'); }));

  assert.equal(memo.size(), 1);
});

test('NO_MEMO_CACHE lit à chaque fois, sans rien garder (services appelés sans mémoire)', async () => {
  const load = countedLoad();
  await NO_MEMO_CACHE.remember('places:', load);
  await NO_MEMO_CACHE.remember('places:', load);
  assert.equal(load.calls, 2);
});
