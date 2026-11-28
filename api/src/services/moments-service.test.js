// Rôle : vérifie les règles des moments (moments-service.js) sans base ni
// serveur : les repositories sont remplacés par des faux, qui notent ce
// qu'on leur demande. On teste ainsi seulement les décisions du service :
// 404, titre gardé ou non, copies, accès propriétaire.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deleteMoment, keepMoment, listMoments } from './moments-service.js';
import { HttpError } from '../errors/http-error.js';
import { PG_ERROR } from '../db/postgres-error-codes.js';

const NOW = new Date('2026-11-28T20:30:00Z');
const DB = { fake: 'pool' };

const COOL_FM = {
  id: 7,
  name: 'Cool FM',
  status: 'active',
  lastTitle: 'Fela Kuti - Zombie',
  lastTitleReadAt: new Date('2026-11-28T20:29:00Z'), // il y a 1 minute
  placeName: 'Lagos',
  countryCode: 'NG',
  countryName: 'Nigeria',
  timezone: 'Africa/Lagos',
};

// Fabrique de faux repositories. Reçoit ce que la « base » contient :
// { station, theme, deleted } et, au besoin, createError : l'erreur que
// l'enregistrement du moment doit lever. Renvoie { repositories, calls }
// où calls garde chaque appel reçu, pour vérifier ce que le service a
// demandé.
function fakeRepositories({ station = COOL_FM, theme = null, deleted = true, createError } = {}) {
  const calls = {};
  const record = (name, value) => (...args) => {
    calls[name] = args;
    return value(...args);
  };
  const repositories = {
    findStationWithPlace: record('findStationWithPlace', () => station),
    findThemeBySlug: record('findThemeBySlug', () => theme),
    createMoment: record('createMoment', (db, moment) => {
      if (createError) throw createError;
      return { id: 1, ...moment };
    }),
    listMomentsOfUser: record('listMomentsOfUser', () => [{ id: 2 }, { id: 1 }]),
    deleteMomentOfUser: record('deleteMomentOfUser', () => deleted),
  };
  return { repositories, calls };
}

// Vérifie qu'une promesse échoue avec une HttpError de ce code et ce message.
async function assertHttpError(promise, status, message) {
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof HttpError);
    assert.equal(error.status, status);
    assert.equal(error.message, message);
    return true;
  });
}

test('keepMoment sans thème copie la station, le lieu et le titre vu s\'il est le titre frais', async () => {
  const { repositories, calls } = fakeRepositories();

  await keepMoment(DB, 42, { stationId: 7, seenTitle: 'Fela Kuti - Zombie' }, { repositories, now: NOW });

  assert.deepEqual(calls.findStationWithPlace, [DB, 7]);
  assert.equal(calls.findThemeBySlug, undefined);
  // La station lue voyage en un seul objet : ses copies (nom, lieu, pays)
  // et son fuseau vont toujours ensemble.
  assert.deepEqual(calls.createMoment, [DB, {
    userId: 42,
    station: COOL_FM,
    theme: null,
    trackTitle: 'Fela Kuti - Zombie',
    keptAt: NOW,
  }]);
});

test('keepMoment avec un thème, reçu par son slug, copie aussi son nom', async () => {
  const { repositories, calls } = fakeRepositories({ theme: { id: 3, name: 'Highlife' } });

  await keepMoment(DB, 42, { stationId: 7, themeSlug: 'highlife' }, { repositories, now: NOW });

  assert.deepEqual(calls.findThemeBySlug, [DB, 'highlife']);
  assert.deepEqual(calls.createMoment[1].theme, { id: 3, name: 'Highlife' });
});

test('keepMoment renvoie le moment créé par le repository', async () => {
  const { repositories } = fakeRepositories();

  const moment = await keepMoment(DB, 42, { stationId: 7 }, { repositories, now: NOW });

  assert.equal(moment.id, 1);
});

test('un titre lu il y a plus de 5 minutes n\'est pas gardé', async () => {
  const station = { ...COOL_FM, lastTitleReadAt: new Date('2026-11-28T20:24:00Z') }; // il y a 6 min
  const { repositories, calls } = fakeRepositories({ station });

  await keepMoment(DB, 42, { stationId: 7, seenTitle: 'Fela Kuti - Zombie' }, { repositories, now: NOW });

  assert.equal(calls.createMoment[1].trackTitle, null);
});

test('une station sans titre lu donne un moment sans titre', async () => {
  const station = { ...COOL_FM, lastTitle: null, lastTitleReadAt: null };
  const { repositories, calls } = fakeRepositories({ station });

  await keepMoment(DB, 42, { stationId: 7 }, { repositories, now: NOW });

  assert.equal(calls.createMoment[1].trackTitle, null);
});

test('une station inconnue : 404, rien n\'est enregistré', async () => {
  const { repositories, calls } = fakeRepositories({ station: null });

  await assertHttpError(keepMoment(DB, 42, { stationId: 7 }, { repositories, now: NOW }), 404, 'Station introuvable');
  assert.equal(calls.createMoment, undefined);
});

test('une station masquée par un admin : même 404, rien n\'est enregistré', async () => {
  const { repositories, calls } = fakeRepositories({ station: { ...COOL_FM, status: 'hidden' } });

  await assertHttpError(keepMoment(DB, 42, { stationId: 7 }, { repositories, now: NOW }), 404, 'Station introuvable');
  assert.equal(calls.createMoment, undefined);
});

test('un thème hors de la liste fermée : 404 sans même lire la base', async () => {
  const { repositories, calls } = fakeRepositories({ theme: { id: 3, name: 'Polka' } });

  await assertHttpError(
    keepMoment(DB, 42, { stationId: 7, themeSlug: 'polka' }, { repositories, now: NOW }),
    404,
    'Thème introuvable',
  );
  assert.equal(calls.findThemeBySlug, undefined);
  assert.equal(calls.createMoment, undefined);
});

test('un thème de la liste absent de la base : 404, rien n\'est enregistré', async () => {
  const { repositories, calls } = fakeRepositories({ theme: null });

  await assertHttpError(
    keepMoment(DB, 42, { stationId: 7, themeSlug: 'highlife' }, { repositories, now: NOW }),
    404,
    'Thème introuvable',
  );
  assert.equal(calls.createMoment, undefined);
});

// Jamais de faux titre en différé (ELS-26) : le navigateur dit quel titre il
// affichait (seenTitle). Le serveur ne garde le titre que s'il est égal à
// celui qu'il lit lui-même, encore frais : le navigateur ne peut pas en
// imposer un.
test('un titre vu différent du titre frais n\'est pas gardé', async () => {
  const { repositories, calls } = fakeRepositories();

  await keepMoment(DB, 42, { stationId: 7, seenTitle: 'Titre inventé' }, { repositories, now: NOW });

  assert.equal(calls.createMoment[1].trackTitle, null);
});

test('sans titre vu (le navigateur affichait « titre indisponible »), aucun titre n\'est gardé', async () => {
  const { repositories, calls } = fakeRepositories();

  await keepMoment(DB, 42, { stationId: 7, seenTitle: null }, { repositories, now: NOW });
  const withNull = calls.createMoment[1].trackTitle;
  await keepMoment(DB, 42, { stationId: 7 }, { repositories, now: NOW });

  assert.equal(withNull, null);
  assert.equal(calls.createMoment[1].trackTitle, null);
});

test('un titre vu égal à un titre devenu trop vieux n\'est pas gardé', async () => {
  const station = { ...COOL_FM, lastTitleReadAt: new Date('2026-11-28T20:24:00Z') }; // il y a 6 min
  const { repositories, calls } = fakeRepositories({ station });

  await keepMoment(DB, 42, { stationId: 7, seenTitle: 'Fela Kuti - Zombie' }, { repositories, now: NOW });

  assert.equal(calls.createMoment[1].trackTitle, null);
});

// Course rare : la station ou le thème est supprimé entre sa lecture et
// l'INSERT. La clé étrangère refuse alors le moment (code 23503) ; l'API
// doit répondre le même 404 qu'un identifiant inconnu, pas une erreur 500.
// pg indique dans « constraint » le nom de la clé étrangère en cause.
function foreignKeyError(constraint) {
  return Object.assign(new Error('violates foreign key constraint'), {
    code: PG_ERROR.FOREIGN_KEY_VIOLATION,
    constraint,
  });
}

test('station supprimée entre la lecture et l\'enregistrement : 404 Station introuvable', async () => {
  const { repositories } = fakeRepositories({ createError: foreignKeyError('moments_station_id_fkey') });

  await assertHttpError(keepMoment(DB, 42, { stationId: 7 }, { repositories, now: NOW }), 404, 'Station introuvable');
});

test('thème supprimé entre la lecture et l\'enregistrement : 404 Thème introuvable', async () => {
  const { repositories } = fakeRepositories({
    theme: { id: 3, name: 'Highlife' },
    createError: foreignKeyError('moments_theme_id_fkey'),
  });

  await assertHttpError(
    keepMoment(DB, 42, { stationId: 7, themeSlug: 'highlife' }, { repositories, now: NOW }),
    404,
    'Thème introuvable',
  );
});

test('une autre erreur de la base n\'est pas maquillée en 404', async () => {
  const unexpected = Object.assign(new Error('connexion perdue'), { code: '08006' });
  const { repositories } = fakeRepositories({ createError: unexpected });

  await assert.rejects(keepMoment(DB, 42, { stationId: 7 }, { repositories, now: NOW }), unexpected);
});

test('listMoments ne demande que les moments du membre connecté', async () => {
  const { repositories, calls } = fakeRepositories();

  const moments = await listMoments(DB, 42, { repositories });

  assert.deepEqual(calls.listMomentsOfUser, [DB, 42]);
  assert.deepEqual(moments, [{ id: 2 }, { id: 1 }]);
});

test('deleteMoment supprime en filtrant par membre', async () => {
  const { repositories, calls } = fakeRepositories({ deleted: true });

  await deleteMoment(DB, 42, 5, { repositories });

  assert.deepEqual(calls.deleteMomentOfUser, [DB, { userId: 42, momentId: 5 }]);
});

test('deleteMoment d\'un moment absent ou d\'un autre membre : le même 404', async () => {
  const { repositories } = fakeRepositories({ deleted: false });

  await assertHttpError(deleteMoment(DB, 42, 5, { repositories }), 404, 'Moment introuvable');
});
