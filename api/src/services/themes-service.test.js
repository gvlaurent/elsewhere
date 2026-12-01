// Rôle : vérifie le service des thèmes seul, sans serveur ni vraie base :
// une fausse base note chaque requête reçue et répond ce que le test veut.
// Le comportement complet (SQL compris) est vérifié par themes-routes.test.js ;
// ici, on vérifie qu'aucune requête inutile n'est envoyée.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getThemeWithStations, listThemes } from './themes-service.js';
import { createMemoCache } from './memo-cache.js';

// Fausse base. Reçoit les lignes à renvoyer pour la liste des stations d'un
// thème et pour le compte par thème. Renvoie { db, queries } : queries
// garde le texte SQL de chaque requête reçue.
function fakeDb({ stations = [], counts = [] }) {
  const queries = [];
  const db = {
    query: async (sql) => {
      queries.push(sql);
      return { rows: sql.includes('count(s.id)') ? counts : stations };
    },
  };
  return { db, queries };
}

const joyFm = {
  id: 1, name: 'Joy FM', streamUrl: 'https://stream.example/joy', homepageUrl: null,
  placeName: 'Accra', countryName: 'Ghana', lastTitle: null, lastTitleReadAt: null,
};

test('un thème qui a des stations ne compte pas les stations des autres thèmes', async () => {
  const { db, queries } = fakeDb({ stations: [joyFm] });

  const result = await getThemeWithStations(db, 'highlife');

  assert.equal(result.stations.length, 1);
  assert.equal(result.neighbor, null);
  // Une seule requête : la liste des stations. Le compte par thème ne sert
  // qu'à choisir un voisin, inutile ici.
  assert.equal(queries.length, 1);
  assert.ok(!queries[0].includes('count(s.id)'));
});

test('un thème vide compte les stations par thème pour choisir son voisin', async () => {
  const { db, queries } = fakeDb({ counts: [{ slug: 'arabesk', stationCount: 2 }] });

  const result = await getThemeWithStations(db, 'fado');

  assert.deepEqual(result.neighbor, { slug: 'arabesk', name: 'Arabesk', stationCount: 2 });
  assert.equal(queries.length, 2);
});

test('listThemes avec une mémoire (ELS-119) : deux demandes, une seule requête, une seule clé', async () => {
  const { db, queries } = fakeDb({ counts: [{ slug: 'jazz', stationCount: 2 }] });
  const memo = createMemoCache();

  const first = await listThemes(db, { memo });
  const second = await listThemes(db, { memo });

  assert.deepEqual(second, first);
  assert.equal(queries.length, 1);
  assert.equal(memo.size(), 1);
});

test('listThemes sans mémoire relit la base à chaque appel', async () => {
  const { db, queries } = fakeDb({ counts: [] });
  await listThemes(db);
  await listThemes(db);
  assert.equal(queries.length, 2);
});
