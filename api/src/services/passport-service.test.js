// Rôle : vérifie les règles du passeport (passport-service.js) sans base ni
// serveur : les repositories sont remplacés par des faux. On teste
// seulement les décisions du service : le membre transmis au SQL, et le
// 404 d'un pays sans moment.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getCountryMoments, getPassport } from './passport-service.js';
import { HttpError } from '../errors/http-error.js';

const DB = { fake: 'pool' };

const LAGOS_MOMENT = {
  id: 3,
  stationId: 7,
  themeId: null,
  stationName: 'Cool FM',
  placeName: 'Lagos',
  countryCode: 'NG',
  countryName: 'Nigeria',
  themeName: null,
  trackTitle: null,
  keptAt: new Date('2026-11-28T20:30:00Z'),
  localTime: '2026-11-28T21:30:00',
};

// Fabrique de faux repositories. Reçoit ce que la « base » contient :
// { countries, moments }. Renvoie { repositories, calls } où calls garde
// les arguments de chaque appel.
function fakeRepositories({ countries = [], moments = [] } = {}) {
  const calls = {};
  const repositories = {
    listCountriesOfUser: (...args) => {
      calls.listCountriesOfUser = args;
      return countries;
    },
    listMomentsOfUserInCountry: (...args) => {
      calls.listMomentsOfUserInCountry = args;
      return moments;
    },
  };
  return { repositories, calls };
}

test('getPassport renvoie les pays du membre, lus pour ce membre seulement', async () => {
  const countries = [{ countryCode: 'NG', countryName: 'Nigeria', momentCount: 2, lastKeptAt: new Date() }];
  const { repositories, calls } = fakeRepositories({ countries });

  const result = await getPassport(DB, 42, { repositories });

  assert.deepEqual(result, countries);
  assert.deepEqual(calls.listCountriesOfUser, [DB, 42]);
});

test('getCountryMoments renvoie le pays (nom du moment le plus récent) et ses moments', async () => {
  const older = { ...LAGOS_MOMENT, id: 1, countryName: 'Nigéria (ancien nom)' };
  const { repositories, calls } = fakeRepositories({ moments: [LAGOS_MOMENT, older] });

  const result = await getCountryMoments(DB, 42, 'NG', { repositories });

  assert.deepEqual(result, {
    country: { countryCode: 'NG', countryName: 'Nigeria' },
    moments: [LAGOS_MOMENT, older],
  });
  assert.deepEqual(calls.listMomentsOfUserInCountry, [DB, { userId: 42, countryCode: 'NG' }]);
});

test('getCountryMoments lève un 404 quand le membre n\'a aucun moment dans ce pays', async () => {
  const { repositories } = fakeRepositories({ moments: [] });

  await assert.rejects(getCountryMoments(DB, 42, 'ZZ', { repositories }), (error) => {
    assert.ok(error instanceof HttpError);
    assert.equal(error.status, 404);
    assert.equal(error.message, 'Pays absent de votre passeport');
    return true;
  });
});
