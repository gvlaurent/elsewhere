// Rôle : vérifie les réglages du cookie de session (config/session.js,
// ADR-0004). Garde-fou de sécurité (ELS-28) : l'option secure doit rester
// vraie partout. Si un jour elle devenait conditionnelle (par exemple
// « secure seulement si NODE_ENV vaut production »), un oubli de réglage en
// ligne ferait voyager le cookie en clair : ce test casserait la CI.
import { test } from 'node:test';
import assert from 'node:assert/strict';

// Recharge config/session.js avec une valeur donnée de NODE_ENV. Reçoit la
// valeur (undefined pour l'effacer) ; renvoie le module chargé.
// Contournement : Node garde en mémoire un module déjà importé ; une
// adresse différente (« ?NODE_ENV=… ») force une nouvelle lecture, qui voit
// la valeur du moment.
async function loadSessionConfigWith(nodeEnv) {
  const previous = process.env.NODE_ENV;
  if (nodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = nodeEnv;
  try {
    return await import(`./session.js?NODE_ENV=${nodeEnv}`);
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
}

test('le cookie de session est Secure, HttpOnly et SameSite=Lax quel que soit NODE_ENV', async () => {
  for (const nodeEnv of [undefined, 'development', 'test', 'production']) {
    const { SESSION_COOKIE_OPTIONS } = await loadSessionConfigWith(nodeEnv);
    assert.equal(SESSION_COOKIE_OPTIONS.secure, true, `NODE_ENV=${nodeEnv}`);
    assert.equal(SESSION_COOKIE_OPTIONS.httpOnly, true, `NODE_ENV=${nodeEnv}`);
    assert.equal(SESSION_COOKIE_OPTIONS.sameSite, 'lax', `NODE_ENV=${nodeEnv}`);
  }
});
