// Rôle : les mesures d'accessibilité des tests de bout en bout (ELS-107,
// vérification de la refonte Atlas), écrites une fois pour plusieurs
// fichiers : clavier-ordinateur, contrastes-ordinateur, tailles-ordinateur
// et telephone-inchange. Aucune librairie d'audit : le navigateur calcule
// les couleurs (getComputedStyle), et la formule de contraste est celle des
// WCAG 2, la même que web/src/atlas-tokens.test.js.
//
// Ce que chaque mesure prouve est décrit dans docs/accessibilite.md.
import { expect } from './fixtures.js';

// Les calculs de couleur, écrits une seule fois et exécutés DANS la page
// (où getComputedStyle donne les couleurs) : lecture d'une couleur CSS,
// mélange d'une couleur semi-transparente avec son fond, luminance et
// rapport de contraste (formule des WCAG 2, la même que
// web/src/atlas-tokens.test.js). Playwright envoie cette fonction à la
// page, qui la range dans window.__e2eContrast.
function installContrastTools() {
  if (window.__e2eContrast) return;
  // Une couleur calculée (« rgb(…) » ou « rgba(…) ») → { r, g, b, a }.
  const parse = (color) => {
    const [r, g, b, a = 1] = color.match(/[\d.]+/g).map(Number);
    return { r, g, b, a };
  };
  // Une couleur posée sur une autre, selon son opacité.
  const blend = (top, under) => ({
    r: top.r * top.a + under.r * (1 - top.a),
    g: top.g * top.a + under.g * (1 - top.a),
    b: top.b * top.a + under.b * (1 - top.a),
    a: 1,
  });
  const luminance = ({ r, g, b }) => {
    const channel = (value) => {
      const c = value / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const ratio = (x, y) => {
    const [light, dark] = [luminance(x), luminance(y)].sort((p, q) => q - p);
    return (light + 0.05) / (dark + 0.05);
  };
  window.__e2eContrast = { parse, blend, ratio };
}

// Pose les calculs dans la page, s'ils n'y sont pas encore (une nouvelle
// page ou un rechargement les efface). Reçoit la page ; ne renvoie rien.
async function withContrastTools(page) {
  await page.evaluate(installContrastTools);
}

// Calcule, dans la page, ce qu'il faut savoir de l'élément qui a le focus :
// son nom lisible, le contour qui le signale (le sien, ou celui d'un parent
// proche, comme le champ arrondi de la recherche qui entoure son <input>),
// et le contraste de ce contour contre le fond réel derrière lui.
// Reçoit la page ; renvoie { name, tag, inPage, outlineStyle, outlineWidth,
// ratio, inViewport }, ou { inPage: false } si le focus a quitté la page
// (barre d'adresse du navigateur, après le dernier élément).
export async function focusState(page) {
  await withContrastTools(page);
  return page.evaluate(() => {
    const element = document.activeElement;
    if (!element || element === document.body) return { inPage: false };
    const { parse, ratio } = window.__e2eContrast;
    // Le fond derrière un contour : celui du premier parent opaque. Le
    // contour est dessiné hors de l'élément (outline-offset), donc sur le
    // fond de son parent.
    const backgroundBehind = (node) => {
      for (let parent = node.parentElement; parent; parent = parent.parentElement) {
        const color = parse(getComputedStyle(parent).backgroundColor);
        if (color.a >= 0.9) return color;
      }
      return { r: 255, g: 255, b: 255, a: 1 };
    };
    // Le contour peut être porté par un parent proche (:focus-within).
    let ring = element;
    for (let step = 0; step < 2 && getComputedStyle(ring).outlineStyle === 'none' && ring.parentElement; step += 1) {
      ring = ring.parentElement;
    }
    const style = getComputedStyle(ring);
    const box = element.getBoundingClientRect();
    return {
      inPage: true,
      tag: element.tagName.toLowerCase(),
      name: (element.getAttribute('aria-label') || element.textContent || element.getAttribute('placeholder') || '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 80),
      outlineStyle: style.outlineStyle,
      outlineWidth: parseFloat(style.outlineWidth),
      ratio: style.outlineStyle === 'none' ? 0 : ratio(parse(style.outlineColor), backgroundBehind(ring)),
      inViewport: box.bottom > 0 && box.right > 0 && box.top < window.innerHeight && box.left < window.innerWidth,
    };
  });
}

// Vérifie que le focus se voit : un contour plein d'au moins 2 px, d'au
// moins 3:1 contre son fond (WCAG 1.4.11), sur un élément visible dans la
// fenêtre. Reçoit la page ; renvoie l'état du focus (pour les messages).
export async function expectFocusVisible(page) {
  const state = await focusState(page);
  const where = `focus sur ${state.tag} « ${state.name} »`;
  expect(state.inPage, 'le focus a quitté la page').toBe(true);
  expect(state.outlineStyle, `${where} : aucun contour`).not.toBe('none');
  expect(state.outlineWidth, `${where} : contour trop fin`).toBeGreaterThanOrEqual(2);
  expect(state.ratio, `${where} : contour à ${state.ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(3);
  expect(state.inViewport, `${where} : hors de la fenêtre`).toBe(true);
  return state;
}

// Avance avec Tab (ou Maj+Tab) jusqu'à ce que l'élément voulu ait le focus,
// en vérifiant à chaque arrêt que le focus se voit. Prouve que l'élément
// s'atteint au clavier, et que rien ne piège le focus en chemin.
// Reçoit la page, le locator visé et { back: true } pour reculer, { max }
// pour le nombre d'arrêts permis. Ne renvoie rien ; échoue avec la liste
// des arrêts si l'élément n'est pas atteint.
export async function tabTo(page, target, { back = false, max = 40 } = {}) {
  const stops = [];
  for (let step = 0; step < max; step += 1) {
    await page.keyboard.press(back ? 'Shift+Tab' : 'Tab');
    const state = await focusState(page);
    // La sortie de la page (après le dernier élément) n'est pas un piège :
    // la touche suivante revient au début. On la note et on continue.
    if (!state.inPage) {
      stops.push('(hors de la page)');
      continue;
    }
    stops.push(`${state.tag} « ${state.name} »`);
    await expectFocusVisible(page);
    if (await target.evaluate((element) => element === document.activeElement).catch(() => false)) return;
  }
  throw new Error(`élément non atteint en ${max} arrêts : ${stops.join(' → ')}`);
}

// Audit des contrastes du texte réellement affiché : pour chaque texte
// visible sous rootSelector, sa couleur (opacité comprise) contre le fond
// réel derrière lui (fonds semi-transparents empilés). Règle WCAG 1.4.3 :
// 4,5:1, ou 3:1 pour un texte de 24 px et plus, ou de 18,66 px et plus en
// gras. Les textes masqués visuellement (lecteurs d'écran) et décoratifs
// (aria-hidden) sont ignorés.
// Reçoit la page et le sélecteur de la zone ; renvoie la liste des couples
// mesurés : { pair, ratio, needed, ok, sample }.
export async function measureTextContrast(page, rootSelector) {
  await withContrastTools(page);
  return page.evaluate((selector) => {
    const { parse, blend, ratio } = window.__e2eContrast;
    // Le fond réel : les fonds des parents, du plus proche au premier
    // opaque, empilés dans l'ordre où ils sont peints.
    const backgroundOf = (element) => {
      const layers = [];
      for (let node = element; node; node = node.parentElement) {
        const color = parse(getComputedStyle(node).backgroundColor);
        if (color.a > 0) layers.push(color);
        if (color.a >= 1) break;
      }
      return layers.reverse().reduce((under, top) => blend(top, under), { r: 255, g: 255, b: 255, a: 1 });
    };
    const text = (color) => `rgb(${Math.round(color.r)}, ${Math.round(color.g)}, ${Math.round(color.b)})`;
    const pairs = new Map();
    const root = document.querySelector(selector);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent.trim()) continue;
      const element = node.parentElement;
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      if (box.width < 2 || box.height < 2 || style.visibility === 'hidden') continue;
      if (element.closest('.visually-hidden, [aria-hidden="true"]')) continue;
      // L'opacité des parents éclaircit aussi le texte.
      let opacity = 1;
      for (let parent = element; parent; parent = parent.parentElement) opacity *= Number(getComputedStyle(parent).opacity);
      const background = backgroundOf(element);
      const color = parse(style.color);
      const shown = blend({ ...color, a: color.a * opacity }, background);
      const size = parseFloat(style.fontSize);
      const bold = Number(style.fontWeight) >= 700;
      const needed = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
      const measured = ratio(shown, background);
      const pair = `${text(shown)} sur ${text(background)}, ${size} px${bold ? ' gras' : ''}`;
      if (!pairs.has(pair)) {
        pairs.set(pair, {
          pair,
          ratio: Math.round(measured * 100) / 100,
          needed,
          ok: measured >= needed,
          sample: `${element.tagName.toLowerCase()}.${String(element.className).split(' ')[0]} « ${node.textContent.trim().slice(0, 40)} »`,
        });
      }
    }
    return [...pairs.values()];
  }, rootSelector);
}

// Vérifie qu'aucun texte de la zone n'est sous son seuil de contraste.
// Reçoit la page, le sélecteur de la zone et le nom de l'état mesuré ;
// renvoie les couples mesurés (pour les compter dans le rapport).
export async function expectReadableText(page, rootSelector, label) {
  // Les fondus d'arrivée (la couverture, ELS-101) éclaircissent le texte
  // pendant une fraction de seconde : on mesure une fois terminés ceux qui
  // ont une fin (les animations en boucle n'en ont pas).
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
        .map((animation) => animation.finished.catch(() => {})),
    ),
  );
  const pairs = await measureTextContrast(page, rootSelector);
  const failing = pairs.filter((pair) => !pair.ok).map((pair) => `${pair.pair} : ${pair.ratio}:1 < ${pair.needed}:1 (${pair.sample})`);
  expect(failing, `contrastes insuffisants (${label})`).toEqual([]);
  expect(pairs.length, `aucun texte mesuré (${label})`).toBeGreaterThan(0);
  return pairs;
}

// Vérifie que la page ne défile pas de côté : rien ne dépasse à droite.
// Reçoit la page ; ne renvoie rien.
export async function expectNoHorizontalScroll(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, 'la page défile horizontalement').toBeLessThanOrEqual(0);
}

// Vérifie qu'un élément est entièrement dans la fenêtre (rien de coupé).
// Reçoit le locator et un nom pour le message ; ne renvoie rien.
export async function expectFullyInViewport(locator, label) {
  const page = locator.page();
  const box = await locator.boundingBox();
  const { width, height } = page.viewportSize();
  expect(box, `${label} : absent`).not.toBeNull();
  expect(box.x, `${label} : coupé à gauche`).toBeGreaterThanOrEqual(0);
  expect(box.y, `${label} : coupé en haut`).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, `${label} : coupé à droite`).toBeLessThanOrEqual(width + 0.5);
  expect(box.y + box.height, `${label} : coupé en bas`).toBeLessThanOrEqual(height + 0.5);
}
