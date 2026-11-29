// Rôle : tests de sécurité des en-têtes HTTP (ELS-28, ADR-0013).
// Menaces : une page d'Elsewhere affichée dans le cadre invisible d'un
// autre site (clickjacking) ; un fichier dont le navigateur devine mal le
// type ; un script injecté qui se charge d'ailleurs ou envoie des données
// ailleurs.
// Preuve attendue :
// - l'API pose ses en-têtes de base (helmet, api/src/app.js) ;
// - l'interface, servie par Render, reçoit les en-têtes de render.yaml.
//   « vite preview » ne les pose pas : le test les lit dans render.yaml et
//   les ajoute lui-même à chaque page, puis vérifie que l'application
//   marche avec eux, écoute comprise, et que la politique de contenu bloque
//   bien un script injecté.
import { readFile } from 'node:fs/promises';
import { parse } from 'yaml';
import { test, expect } from '../support/fixtures.js';

// Le vrai lecteur audio du navigateur, pour vérifier que la politique de
// contenu laisse passer le son d'une radio en HTTPS.
test.use({ simulatedAudio: false });

// Lit les en-têtes que Render pose sur les pages de l'interface. Ne reçoit
// rien ; renvoie un objet { nom: valeur }.
async function readInterfaceHeaders() {
  const blueprint = parse(await readFile(new URL('../../render.yaml', import.meta.url), 'utf8'));
  const web = blueprint.services.find((service) => service.name === 'elsewhere-web');
  return Object.fromEntries((web.headers ?? []).map((header) => [header.name, header.value]));
}

// Fabrique un son WAV muet de quelques secondes, servi à la place du flux
// d'une radio. Reçoit la durée en secondes ; renvoie un Buffer.
// Format : 8 000 échantillons de 8 bits par seconde, en mono ; la valeur
// 128 est le silence en 8 bits.
function silentWav(seconds) {
  const sampleRate = 8000;
  const dataSize = sampleRate * seconds;
  const wav = Buffer.alloc(44 + dataSize, 128);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + dataSize, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); // taille du bloc « fmt »
  wav.writeUInt16LE(1, 20); // PCM, sans compression
  wav.writeUInt16LE(1, 22); // mono
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate, 28); // octets par seconde
  wav.writeUInt16LE(1, 32); // octets par échantillon
  wav.writeUInt16LE(8, 34); // bits par échantillon
  wav.write('data', 36);
  wav.writeUInt32LE(dataSize, 40);
  return wav;
}

test('l’API pose ses en-têtes de sécurité de base, sans annoncer son outil', async ({ request }) => {
  for (const path of ['/api/health', '/api/places', '/api/nexiste-pas']) {
    const headers = (await request.get(path)).headers();
    expect(headers['x-content-type-options'], path).toBe('nosniff');
    expect(headers['x-frame-options'], path).toBe('DENY');
    // La même politique que les pages de l'interface (render.yaml) : une
    // seule pour tout le site, même si Render ajoute ses en-têtes à /api.
    expect(headers['referrer-policy'], path).toBe('strict-origin-when-cross-origin');
    expect(headers['x-powered-by'], path).toBeUndefined();
  }
});

test('render.yaml donne à l’interface une politique de contenu stricte et les en-têtes de base', async () => {
  const headers = await readInterfaceHeaders();
  expect(headers['X-Frame-Options']).toBe('DENY');
  expect(headers['X-Content-Type-Options']).toBe('nosniff');
  expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');

  const csp = headers['Content-Security-Policy'];
  expect(csp).toContain("script-src 'self'");
  expect(csp).toContain("connect-src 'self'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("object-src 'none'");
  // Le son des radios, de n'importe quelle adresse, mais en HTTPS.
  expect(csp).toContain("media-src 'self' https:");
  expect(csp).not.toContain('unsafe-inline');
  expect(csp).not.toContain('unsafe-eval');
});

test('avec les en-têtes de render.yaml, on écoute une radio en HTTPS sans aucun blocage, et un script injecté est bloqué', async ({ page, baseURL }) => {
  const headers = await readInterfaceHeaders();
  const appOrigin = new URL(baseURL).origin;

  // Chaque page de l'interface reçoit les en-têtes de Render, comme en
  // ligne. Les autres requêtes (scripts, styles, API) passent sans changement.
  await page.route(
    (url) => url.origin === appOrigin,
    async (route) => {
      if (route.request().resourceType() !== 'document') return route.fallback();
      const response = await route.fetch();
      return route.fulfill({ response, headers: { ...response.headers(), ...headers } });
    },
  );
  // Le flux de la radio (domaine .invalid) est servi par le test : un son
  // muet, lu par le vrai élément audio du navigateur.
  await page.route('https://flux.e2e.invalid/**', (route) =>
    route.fulfill({ status: 200, contentType: 'audio/wav', body: silentWav(20) }),
  );
  // Le navigateur signale chaque blocage par la politique de contenu par
  // un événement « securitypolicyviolation » : on les note tous.
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.__cspViolations.push(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });

  await page.goto('/lieux');
  await page.getByRole('link', { name: /Lagos, Nigeria/ }).click();
  await page.getByRole('button', { name: 'Écouter Lagos Groove' }).click();
  await page.getByRole('region', { name: 'Mini-lecteur' }).getByRole('link').click();
  // Le vrai son est arrivé : l'élément audio a envoyé « playing ».
  await expect(page.getByText('En direct', { exact: true })).toBeVisible();
  await expect(page.getByText('Burna Boy – Last Last')).toBeVisible();
  await page.goto('/themes');
  await expect(page.getByRole('link', { name: 'Jazz · 2' })).toBeVisible();

  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);

  // La politique est bien active : un script écrit dans la page par un
  // pirate n'est pas exécuté, et le navigateur signale le blocage. Le
  // signalement est asynchrone : on attend l'événement au lieu d'un délai fixe.
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'window.__injected = true';
    document.body.append(script);
  });
  await expect.poll(() => page.evaluate(() => window.__cspViolations)).toEqual([expect.stringMatching(/^script-src/)]);
  expect(await page.evaluate(() => window.__injected === true)).toBe(false);
});
