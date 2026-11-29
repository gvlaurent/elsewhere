// Rôle : vérifie que la liste fermée des thèmes (themes.js) ne peut pas
// être modifiée par erreur pendant que l'application tourne : ni la liste,
// ni un thème, ni ses étiquettes (ELS-72).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEMES } from './themes.js';

test('la liste des thèmes, chaque thème et ses étiquettes sont figés', () => {
  assert.equal(Object.isFrozen(THEMES), true);
  for (const theme of THEMES) {
    assert.equal(Object.isFrozen(theme), true, `thème ${theme.slug}`);
    assert.equal(Object.isFrozen(theme.tags), true, `étiquettes de ${theme.slug}`);
  }
});

test('modifier un thème ou ses étiquettes lève une erreur (mode strict des modules)', () => {
  const [afrobeats] = THEMES;
  assert.throws(() => { afrobeats.neighbor = 'rock'; }, TypeError);
  assert.throws(() => { afrobeats.tags.push('pop'); }, TypeError);
  assert.equal(afrobeats.neighbor, 'highlife');
  assert.equal(afrobeats.tags.includes('pop'), false);
});
