// Rôle : fabrique les drapeaux en pixels de tous les pays (ELS-85,
// ADR-0020), à partir des drapeaux libres de la bibliothèque flag-icons
// (licence MIT). Il écrit, dans web/public/flags/ :
// - <code>.svg : un drapeau de 18 × 12 pixels par code pays ISO 3166-1 à
//   deux lettres, en minuscules (« ng.svg »), servi tel quel par Elsewhere
//   à l'adresse /flags/<code>.svg ;
// - LICENSE : la licence MIT de flag-icons, que la licence oblige à garder
//   à côté de ce qui en est tiré.
// Et, dans web/src/components/flag-codes.js, la liste des codes qui ont un
// drapeau : PixelFlag la lit pour savoir, sans rien demander au réseau,
// s'il peut montrer un drapeau ou s'il garde l'antenne.
//
// Les six drapeaux dessinés à la main (Colombie, Ghana, Nigeria, Portugal,
// Sénégal, Turquie, ADR-0015) gardent leur dessin : ils sont fabriqués par
// web/scripts/build-pixel-art.js dans src/assets/pixel/flags/, et ce
// script les recopie à l'identique au lieu de les tirer de flag-icons.
// Ainsi, les 249 drapeaux sont servis par le même chemin.
//
// Ce script n'est PAS lancé par « npm run build » : les fichiers produits
// sont versionnés. On ne le relance que pour changer de version de
// flag-icons ou de méthode.
//
// Source : le paquet npm flag-icons, version 7.6.0 (dépôt lipis/flag-icons,
// © 2013 Panayiotis Lipiridis, licence MIT), téléchargé à part puis
// décompressé ; on donne au script le dossier « package » obtenu. Le
// script ne va jamais sur le réseau. Lancement, depuis web/ :
//   npm pack flag-icons@7.6.0            (dans un dossier temporaire)
//   tar -xzf flag-icons-7.6.0.tgz
//   node scripts/build-pixel-flags.js chemin/vers/package
//
// Méthode (détails dans l'ADR-0020) : chaque SVG de flag-icons (4:3) est
// rendu en 180 × 120 pixels, étiré en 3:2, sans anticrénelage ni fond ;
// puis chaque case de 10 × 10 prend sa couleur la plus fréquente, une
// couleur rare dans le drapeau (un emblème) pesant plus (chooseColor). Une
// case surtout vide reste transparente (les coins du drapeau du Népal).
// Le rendu SVG passe par @resvg/resvg-js, une dépendance de développement
// seulement : l'application n'en a pas besoin pour fonctionner.
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import process from 'node:process'
import { Resvg } from '@resvg/resvg-js'

// La taille d'un drapeau, en pixels : celle des six drapeaux dessinés à la
// main (proportion 3:2).
export const FLAG_WIDTH = 18
export const FLAG_HEIGHT = 12

// Chaque pixel du drapeau est d'abord rendu en un carré de 10 × 10 points :
// assez pour qu'une bande ou un emblème y pèse son vrai poids.
const SAMPLES_PER_PIXEL = 10

// Les codes des six drapeaux dessinés à la main (ADR-0015).
export const HANDMADE_CODES = Object.freeze(['co', 'gh', 'ng', 'pt', 'sn', 'tr'])

// Les chemins utilisés quand le script est lancé pour de vrai, à partir
// de web/. Reçoit le dossier web/ ; renvoie les chemins de buildFlags.
function defaultPaths(webDir) {
  return {
    handmadeDir: join(webDir, 'src/assets/pixel/flags'),
    outputDir: join(webDir, 'public/flags'),
    codesModulePath: join(webDir, 'src/components/flag-codes.js'),
  }
}

// Choisit les drapeaux à fabriquer. Reçoit l'index de flag-icons
// (country.json : [{ code, name, iso }]) et la liste des codes dont un
// fichier existe dans flags/4x3/. Renvoie :
// - kept : les codes gardés, triés : un pays ISO 3166-1 (iso: true) à deux
//   lettres, dont le fichier existe ;
// - excluded : les autres, triés, avec leur raison. Ce sont les régions
//   (« gb-eng », « es-ct »), les codes spéciaux (« eu », « un », « xx »,
//   « xk » : flag-icons les marque iso: false) et un code sans fichier.
export function selectCodes(countries, availableCodes) {
  const available = new Set(availableCodes)
  const kept = []
  const excluded = []
  for (const { code, name, iso } of countries) {
    if (!iso || !/^[a-z]{2}$/.test(code)) {
      excluded.push({ code, name, reason: 'région ou code spécial' })
    } else if (!available.has(code)) {
      excluded.push({ code, name, reason: 'fichier absent de la source' })
    } else {
      kept.push(code)
    }
  }
  const byCode = (a, b) => a.code.localeCompare(b.code)
  return { kept: kept.sort(), excluded: excluded.sort(byCode) }
}

// Rend un SVG de flag-icons en pixels. Reçoit le texte du SVG et, pour
// les essais de l'ADR-0020, les réglages du choix de couleur (voir
// chooseColor). Renvoie la grille des couleurs (grid[y][x] : « #rrggbb »,
// ou null pour un pixel transparent), de FLAG_HEIGHT lignes et FLAG_WIDTH
// colonnes.
export function pixelateFlag(svgText, options = CHOICE) {
  const width = FLAG_WIDTH * SAMPLES_PER_PIXEL
  const height = FLAG_HEIGHT * SAMPLES_PER_PIXEL
  // Contournement : flag-icons dessine en 4:3 (viewBox 640 × 480), nos
  // drapeaux sont en 3:2. On impose la taille de sortie à la balise <svg>,
  // et preserveAspectRatio="none" étire le dessin au lieu de laisser des
  // bandes vides sur les côtés (choix de l'ADR-0020).
  const stretched = svgText.replace(
    /<svg\b/,
    `<svg width="${width}" height="${height}" preserveAspectRatio="none"`,
  )
  // shapeRendering 1 = crispEdges : aucun anticrénelage, donc chaque point
  // rendu a une vraie couleur du drapeau, jamais un mélange flou de deux.
  // Pas de fond : là où la source ne peint rien (les coins du drapeau du
  // Népal, qui n'est pas rectangulaire), le point reste transparent, et le
  // pixel aussi si c'est le cas de la plus grande partie de sa case.
  const rgba = new Resvg(stretched, { fitTo: { mode: 'original' }, shapeRendering: 1 }).render().pixels

  // La couleur de chaque point (null : transparent), puis la part de chaque
  // couleur dans tout le drapeau.
  const samples = []
  const totals = new Map()
  for (let offset = 0; offset < rgba.length; offset += 4) {
    const color = sampleColor(rgba, offset)
    samples.push(color)
    totals.set(color, (totals.get(color) ?? 0) + 1)
  }

  return Array.from({ length: FLAG_HEIGHT }, (_, row) =>
    Array.from({ length: FLAG_WIDTH }, (_, column) => {
      // On compte les couleurs des 10 × 10 points de la case.
      const counts = new Map()
      for (let dy = 0; dy < SAMPLES_PER_PIXEL; dy += 1) {
        for (let dx = 0; dx < SAMPLES_PER_PIXEL; dx += 1) {
          const color = samples[(row * SAMPLES_PER_PIXEL + dy) * width + column * SAMPLES_PER_PIXEL + dx]
          counts.set(color, (counts.get(color) ?? 0) + 1)
        }
      }
      return chooseColor(counts, totals, samples.length, options)
    }),
  )
}

// La couleur d'un point rendu. Reçoit les octets RGBA et la position du
// point ; renvoie « #rrggbb », ou null s'il est plus qu'à moitié
// transparent. Un point en partie transparent (une forme peinte avec
// opacité) est mêlé à du blanc, comme sur le fond clair d'Elsewhere.
function sampleColor(rgba, offset) {
  const alpha = rgba[offset + 3]
  if (alpha < 128) return null
  // resvg rend des couleurs « prémultipliées » : déjà multipliées par
  // l'opacité. Ajouter le blanc manquant revient à poser le point sur du blanc.
  const onWhite = (value) => Math.min(255, value + 255 - alpha)
  return toHex(onWhite(rgba[offset]), onWhite(rgba[offset + 1]), onWhite(rgba[offset + 2]))
}

// Le réglage retenu pour choisir la couleur d'un pixel (voir chooseColor
// et l'ADR-0020).
const CHOICE = Object.freeze({ emphasis: 1, minShare: 0.2 })

// Choisit la couleur d'un pixel. Reçoit :
// - counts : la Map couleur → nombre de points dans sa case ;
// - totals : la Map couleur → nombre de points dans tout le drapeau ;
// - total : le nombre de points du drapeau ;
// - emphasis et minShare : le réglage. Avec emphasis à 0, c'est la couleur
//   la plus fréquente de la case. Au-dessus, une couleur rare dans le
//   drapeau (un emblème) pèse plus : son nombre est multiplié par
//   (1 / sa part du drapeau) puissance emphasis, à condition de couvrir au
//   moins minShare de la case. Deux bandes de même surface gardent le même
//   poids : leur limite ne bouge pas.
// Renvoie la couleur, ou null (transparent). En cas d'égalité, la première
// dans l'ordre alphabétique : le résultat ne dépend jamais de l'ordre de
// lecture, et le SVG ne change pas d'un lancement à l'autre.
export function chooseColor(counts, totals, total, { emphasis, minShare }) {
  const cellSize = [...counts.values()].reduce((sum, count) => sum + count, 0)
  let best = null
  for (const [color, count] of counts) {
    // La transparence n'est jamais renforcée : seulement les couleurs.
    const boosted = color !== null && count >= minShare * cellSize
    const score = boosted ? count * (total / totals.get(color)) ** emphasis : count
    const key = color ?? ''
    if (best === null || score > best.score || (score === best.score && key < best.key)) {
      best = { color, score, key }
    }
  }
  return best.color
}

// Écrit une couleur en hexadécimal. Reçoit rouge, vert et bleu (0 à 255) ;
// renvoie « #rrggbb ».
function toHex(red, green, blue) {
  return `#${[red, green, blue].map((value) => value.toString(16).padStart(2, '0')).join('')}`
}

// Transforme une grille de couleurs en SVG, au format des autres dessins
// en pixels (toSvg dans build-pixel-art.js) : un seul <path> par couleur,
// et shape-rendering="crispEdges" pour des bords nets à toutes les tailles.
// Pour un fichier plus court, les pixels voisins de même couleur sur une
// ligne forment un seul rectangle (« M x y h3 v1 h-3 z »). Aucune balise
// <style> : la politique de contenu de render.yaml ne la permettrait pas.
// Reçoit la grille (null : pixel transparent) ; renvoie le texte du
// fichier SVG.
export function gridToSvg(grid) {
  const byColor = new Map()
  grid.forEach((line, y) => {
    let x = 0
    while (x < line.length) {
      const color = line[x]
      let run = 1
      while (x + run < line.length && line[x + run] === color) run += 1
      // Un pixel transparent (null) n'est pas dessiné.
      if (color !== null) {
        const commands = byColor.get(color) ?? []
        commands.push(`M${x} ${y}h${run}v1h-${run}z`)
        byColor.set(color, commands)
      }
      x += run
    }
  })
  const paths = [...byColor].map(([color, commands]) => `<path fill="${color}" d="${commands.join('')}"/>`)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FLAG_WIDTH} ${FLAG_HEIGHT}" ` +
    `shape-rendering="crispEdges">${paths.join('')}</svg>\n`
  )
}

// Le texte du module des codes. Reçoit la liste triée des codes ; renvoie
// le fichier JavaScript, avec son en-tête.
function codesModule(codes) {
  return `// Rôle : la liste des codes pays (ISO 3166-1, deux lettres, en minuscules)
// qui ont un drapeau en pixels dans web/public/flags/ (ELS-85, ADR-0020).
// PixelFlag (PixelArt.jsx) la lit pour savoir, sans requête réseau, s'il
// montre un drapeau ou garde la petite antenne : jamais une image cassée.
//
// FICHIER PRODUIT : ne pas le modifier à la main. Il est écrit par
// web/scripts/build-pixel-flags.js.
export const FLAG_CODES = Object.freeze(${JSON.stringify(codes)})

// Les drapeaux dessinés à la main (ADR-0015), les autres étant tirés de
// flag-icons : la planche des drapeaux les marque (e2e/tests/planche-drapeaux.test.js).
export const HANDMADE_FLAG_CODES = Object.freeze(${JSON.stringify([...HANDMADE_CODES])})
`
}

// La liste des drapeaux faits à la main, en français : « co, gh, ng, pt,
// sn et tr ». Ne reçoit rien ; renvoie le texte, tiré de HANDMADE_CODES.
function handmadeList() {
  return `${HANDMADE_CODES.slice(0, -1).join(', ')} et ${HANDMADE_CODES.at(-1)}`
}

// Le texte du fichier LICENSE posé à côté des drapeaux. Reçoit la version
// de flag-icons et le texte de sa licence, lu dans le paquet ; renvoie le
// fichier : une courte mention, puis la licence recopiée telle quelle.
function licenseFile(version, licenseText) {
  return (
    `Les drapeaux de ce dossier sont tirés de flag-icons ${version}\n` +
    '(https://github.com/lipis/flag-icons), réduits en pixels par\n' +
    'web/scripts/build-pixel-flags.js (Elsewhere, ELS-85). Les six drapeaux\n' +
    `${handmadeList()} sont dessinés à la main pour Elsewhere\n` +
    '(web/scripts/build-pixel-art.js) et ne viennent pas de flag-icons.\n' +
    '\n' +
    'Licence de flag-icons :\n' +
    '\n' +
    licenseText
  )
}

// Fabrique tous les drapeaux. Reçoit les chemins :
// - sourceDir : le dossier « package » de flag-icons ;
// - handmadeDir : le dossier des six drapeaux dessinés à la main ;
// - outputDir : le dossier où écrire les drapeaux et LICENSE ;
// - codesModulePath : le fichier où écrire la liste des codes.
// Renvoie { codes, excluded } pour le compte rendu.
export async function buildFlags({ sourceDir, handmadeDir, outputDir, codesModulePath }) {
  const countries = JSON.parse(await readFile(join(sourceDir, 'country.json'), 'utf8'))
  const { version } = JSON.parse(await readFile(join(sourceDir, 'package.json'), 'utf8'))
  const licenseText = await readFile(join(sourceDir, 'LICENSE'), 'utf8')
  const flagsDir = join(sourceDir, 'flags', '4x3')
  const availableCodes = (await readdir(flagsDir))
    .filter((file) => file.endsWith('.svg'))
    .map((file) => file.slice(0, -'.svg'.length))
  const { kept, excluded } = selectCodes(countries, availableCodes)

  await mkdir(outputDir, { recursive: true })
  for (const code of kept) {
    // Un drapeau dessiné à la main n'est jamais remplacé.
    if (HANDMADE_CODES.includes(code)) continue
    const svg = await readFile(join(flagsDir, `${code}.svg`), 'utf8')
    await writeFile(join(outputDir, `${code}.svg`), gridToSvg(pixelateFlag(svg)))
  }
  // Les six dessins faits à la main, recopiés à l'identique, même si la
  // source n'avait pas leur pays.
  for (const code of HANDMADE_CODES) {
    await copyFile(join(handmadeDir, `${code}.svg`), join(outputDir, `${code}.svg`))
  }
  await writeFile(join(outputDir, 'LICENSE'), licenseFile(version, licenseText))

  const codes = [...new Set([...kept, ...HANDMADE_CODES])].sort()
  await writeFile(codesModulePath, codesModule(codes))
  return { codes, excluded }
}

// Point d'entrée : lit le dossier de flag-icons donné en argument, écrit
// les drapeaux, puis affiche ce qui a été écarté.
async function main() {
  const sourceDir = process.argv[2]
  if (!sourceDir) {
    console.error('Usage : node scripts/build-pixel-flags.js chemin/vers/flag-icons/package')
    process.exit(1)
  }
  const { codes, excluded } = await buildFlags({ sourceDir, ...defaultPaths(join(import.meta.dirname, '..')) })
  console.log(`${codes.length} drapeaux écrits dans web/public/flags/`)
  console.log(`${excluded.length} codes écartés :`)
  for (const { code, name, reason } of excluded) console.log(`- ${code} (${name}) : ${reason}`)
}

// Le script ne se lance que s'il est appelé directement (node scripts/…),
// pas quand les tests l'importent. import.meta.filename : le chemin de ce
// fichier, donné par Node.js (il est absent sous Vitest, et c'est voulu).
if (import.meta.filename && process.argv[1] === import.meta.filename) await main()
