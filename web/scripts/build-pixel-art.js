// Rôle : fabrique les illustrations en pixel art de l'interface (ELS-78,
// ADR-0015), sous forme de fichiers SVG rangés dans web/src/assets/pixel/ :
// - world-map.svg : la carte du monde en pixels, un carré par « pixel »,
//   aux couleurs du prototype (prototype/assets/ecran_2.webp) ;
// - antenna.svg : la petite antenne et ses ondes, vignette neutre de la
//   carte de la station (elle ne représente aucun lieu réel) ;
// - wave-logo.svg : le logo en forme d'onde, à côté du nom Elsewhere ;
// - dice.svg : le dé du bouton « Surprends-moi » (ELS-80) ;
// - web/public/favicon.svg : l'icône de l'onglet du navigateur, le
//   logo en onde sur un carré bleu nuit (ELS-84) ;
// - ../atlas/land-dots.svg : le fond en pointillé de la carte Atlas de
//   l'ordinateur (ELS-98, ADR-0027), un point par case de 1,5 degré dont le
//   centre est sur la terre. Sans couleur : l'interface s'en sert comme
//   masque, et la couleur vient du jeton --pointille-carte (index.css) ;
// - flags/<code>.svg : les drapeaux des six pays des lieux de départ
//   (api/src/config/starting-places.js), en pixels, nommés par leur code
//   ISO 3166-1 en minuscules (co, gh, ng, pt, sn, tr). L'interface ne les
//   importe pas : web/scripts/build-pixel-flags.js les recopie tels quels
//   dans web/public/flags/, avec les drapeaux des autres pays (ELS-85,
//   ADR-0020). Après avoir changé un de ces six dessins, relancer
//   build-pixel-flags.js, sinon l'interface garde l'ancien.
//
// Ce script n'est PAS lancé par « npm run build » : les SVG produits sont
// versionnés dans le dépôt, et l'interface importe les autres comme des
// images. On ne le relance que pour changer le dessin.
//
// Source de la carte : le contour des terres « ne_110m_land » de Natural
// Earth (https://www.naturalearthdata.com/), dans le domaine public.
// Fichier utilisé, version 5.1.2 :
// https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_110m_land.geojson
//
// Lancement, depuis web/ (le fichier GeoJSON est téléchargé à part, puis
// donné en argument : le script ne va jamais sur le réseau) :
//   node scripts/build-pixel-art.js chemin/vers/ne_110m_land.geojson
//
// Aucune dépendance : seulement Node.js.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import process from 'node:process'
// La grille de la carte est partagée avec la page des lieux, qui pose les
// antennes par-dessus (ELS-80) : les deux suivent la même projection.
import { LAND_DOTS_GRID, WORLD_MAP_GRID, cellCenter } from '../src/map/world-map-grid.js'

const OUTPUT_DIR = new URL('../src/assets/pixel/', import.meta.url)
const ATLAS_DIR = new URL('../src/assets/atlas/', import.meta.url)

// Les trois bleus clairs de la carte du prototype, mélangés pour imiter
// son grain. Purement décoratifs : la carte ne porte aucune information.
const MAP_COLORS = ['#cfe8fa', '#bcdcf6', '#a9cdee']

// Couleurs des petits dessins : les bleus du prototype (L, C et D sont
// aussi des variables de web/src/index.css) et des teintes intermédiaires
// relevées dans ses images (w, g, h, r), propres aux dessins.
const SPRITE_COLORS = {
  w: '#8cc4f5', // ondes
  L: '#2d8aff', // lumière de l'antenne
  C: '#e5faff', // cœur de la lumière
  D: '#0f2747', // structure de l'antenne
  B: '#126cc5', // croisillons
  g: '#5f86b8', // île
  h: '#9db8d8', // sommet de l'île, éclairé
  r: '#cfe4fb', // reflet dans l'eau
}

// L'antenne, 24 × 24 pixels. Seule la moitié gauche est dessinée : la
// moitié droite en est le miroir (mirrorRows), ce qui garantit un dessin
// symétrique. « . » est un pixel vide (transparent).
const ANTENNA_LEFT_HALF = [
  '............',
  '......ww....',
  '.....w....ww',
  '....w...ww..',
  '....w..w...L',
  '....w..w..LC',
  '....w..w..LC',
  '....w...w..L',
  '.....w.....D',
  '......w....D',
  '..........DB',
  '..........D.',
  '.........DBD',
  '.........D.D',
  '........DBD.',
  '........D.D.',
  '.......DBDBD',
  '.......D..D.',
  '......DBDBDB',
  '...gg.D.....',
  '..gggghhhhhh',
  '.ggggggggggg',
  '............',
  '..rrrrrrrrrr',
]

// Le dé du bouton « Surprends-moi » (ELS-80), 12 × 12 pixels : contour et
// points bleus (la face « 3 »), face blanche. Sa palette est la sienne.
const DICE = {
  palette: { B: '#126cc5', W: '#ffffff' },
  rows: [
    '.BBBBBBBBBB.',
    'BWWWWWWWWWWB',
    'BWBBWWWWWWWB',
    'BWBBWWWWWWWB',
    'BWWWWWWWWWWB',
    'BWWWWBBWWWWB',
    'BWWWWBBWWWWB',
    'BWWWWWWWWWWB',
    'BWWWWWWWBBWB',
    'BWWWWWWWBBWB',
    'BWWWWWWWWWWB',
    '.BBBBBBBBBB.',
  ],
}

// Hauteur, en pixels, de chaque barre du logo en forme d'onde (13 barres,
// centrées verticalement sur 11 pixels de haut ; une hauteur impaire
// garde chaque barre centrée sur un pixel entier).
const WAVE_BARS = [1, 3, 1, 5, 9, 11, 7, 3, 5, 9, 5, 3, 1]

// Les drapeaux, 18 × 12 pixels (proportion 3:2, assez pour des bandes
// égales : tiers de 6 colonnes ou de 4 lignes). Chaque drapeau a sa
// palette (couleurs officielles) et son dessin, ligne par ligne, sans
// pixel vide. Les emblèmes sont simplifiés en quelques pixels : étoile
// noire du Ghana, étoile verte du Sénégal, croissant et étoile de la
// Turquie, sphère armillaire et écu du Portugal.
const FLAGS = {
  // Colombie : jaune sur la moitié, puis bleu et rouge.
  co: {
    palette: { Y: '#fcd116', B: '#003893', R: '#ce1126' },
    rows: [...repeat('Y'.repeat(18), 6), ...repeat('B'.repeat(18), 3), ...repeat('R'.repeat(18), 3)],
  },
  // Ghana : rouge, or et vert, étoile noire au centre de la bande d'or.
  gh: {
    palette: { R: '#ce1126', Y: '#fcd116', V: '#006b3f', K: '#000000' },
    rows: [
      ...repeat('R'.repeat(18), 4),
      'YYYYYYYYKKYYYYYYYY',
      'YYYYYYKKKKKKYYYYYY',
      'YYYYYYYKKKKYYYYYYY',
      'YYYYYYYKYYKYYYYYYY',
      ...repeat('V'.repeat(18), 4),
    ],
  },
  // Nigeria : vert, blanc, vert, en bandes verticales.
  ng: {
    palette: { V: '#008751', W: '#ffffff' },
    rows: repeat('VVVVVVWWWWWWVVVVVV', 12),
  },
  // Portugal : vert (2/5) et rouge (3/5) ; sur la limite, la sphère
  // armillaire jaune entoure l'écu (rouge, blanc, quinas bleues).
  pt: {
    palette: { V: '#046a38', R: '#da291c', Y: '#ffe000', W: '#ffffff', B: '#003399' },
    rows: [
      ...repeat('VVVVVVVRRRRRRRRRRR', 3),
      'VVVVVYYYYRRRRRRRRR',
      'VVVVYRRRRYRRRRRRRR',
      'VVVVYRBWRYRRRRRRRR',
      'VVVVYRWBRYRRRRRRRR',
      'VVVVYYRRYYRRRRRRRR',
      'VVVVVYYYYRRRRRRRRR',
      ...repeat('VVVVVVVRRRRRRRRRRR', 3),
    ],
  },
  // Sénégal : vert, jaune, rouge, étoile verte au centre.
  sn: {
    palette: { V: '#00853f', Y: '#fdef42', R: '#e31b23' },
    rows: [
      ...repeat('VVVVVVYYYYYYRRRRRR', 4),
      'VVVVVVYYVVYYRRRRRR',
      'VVVVVVYVVVVYRRRRRR',
      'VVVVVVYYVVYYRRRRRR',
      'VVVVVVYVYYVYRRRRRR',
      ...repeat('VVVVVVYYYYYYRRRRRR', 4),
    ],
  },
  // Turquie : croissant et étoile blancs sur fond rouge.
  tr: {
    palette: { R: '#e30a17', W: '#ffffff' },
    rows: [
      ...repeat('R'.repeat(18), 2),
      'RRRRRWWWWRRRRRRRRR',
      'RRRWWWWRRRRRRRRRRR',
      'RRWWWRRRRRRWWRRRRR',
      'RRWWWRRRRWWWWWWRRR',
      'RRWWWRRRRRWWWWRRRR',
      'RRWWWRRRRRWRRWRRRR',
      'RRRWWWWRRRRRRRRRRR',
      'RRRRRWWWWRRRRRRRRR',
      ...repeat('R'.repeat(18), 2),
    ],
  },
}

// Répète une ligne de dessin. Reçoit la ligne et le nombre de fois ;
// renvoie la liste des lignes.
function repeat(line, times) {
  return Array.from({ length: times }, () => line)
}

// Petit générateur pseudo-aléatoire déterministe : le même pixel reçoit
// toujours la même nuance, donc le SVG ne change pas d'un lancement à
// l'autre (un diff Git propre). Reçoit les coordonnées ; renvoie 0, 1 ou 2.
function shadeFor(column, row) {
  const hash = Math.sin(column * 12.9898 + row * 78.233) * 43758.5453
  const value = hash - Math.floor(hash)
  if (value < 0.55) return 0
  return value < 0.85 ? 1 : 2
}

// Dit si un point est dans un anneau de polygone (algorithme du « rayon » :
// on compte combien de bords une demi-droite horizontale traverse ; un
// nombre impair veut dire « dedans »). Reçoit [lon, lat] et l'anneau
// (liste de [lon, lat]) ; renvoie un booléen.
function isInsideRing([x, y], ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    const crosses = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi
    if (crosses) inside = !inside
  }
  return inside
}

// Dit si un point est sur la terre. Reçoit [lon, lat] et la liste des
// polygones (chacun : un contour extérieur, puis ses trous éventuels, comme
// les grands lacs) ; renvoie un booléen.
function isLand(point, polygons) {
  return polygons.some(
    ([outer, ...holes]) => isInsideRing(point, outer) && !holes.some((hole) => isInsideRing(point, hole)),
  )
}

// Lit le GeoJSON de Natural Earth. Reçoit son chemin ; renvoie la liste de
// tous ses polygones (un « MultiPolygon » est déplié en plusieurs).
async function readLandPolygons(path) {
  const geojson = JSON.parse(await readFile(path, 'utf8'))
  return geojson.features.flatMap(({ geometry }) =>
    geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates,
  )
}

// Transforme une liste de pixels en SVG. Chaque couleur devient un seul
// <path> fait de petits carrés (« M x y h1 v1 h-1 z »), bien plus léger
// qu'un <rect> par pixel. Reçoit la largeur et la hauteur de la grille, les
// pixels ({ x, y, color }) et la taille d'un carré (1 = carrés jointifs,
// 0.8 = carrés séparés par un fin joint, comme la carte du prototype).
// Renvoie le texte du fichier SVG.
// shape-rendering="crispEdges" garde des bords nets à toutes les tailles.
// Aucune balise <style> ni attribut style : la politique de contenu de
// render.yaml (style-src 'self') les bloquerait si le SVG était un jour
// collé dans la page.
function toSvg(width, height, pixels, cellSize = 1) {
  const offset = (1 - cellSize) / 2
  const byColor = new Map()
  for (const { x, y, color } of pixels) {
    const commands = byColor.get(color) ?? []
    commands.push(`M${round(x + offset)} ${round(y + offset)}h${cellSize}v${cellSize}h-${cellSize}z`)
    byColor.set(color, commands)
  }
  const paths = [...byColor].map(([color, commands]) => `<path fill="${color}" d="${commands.join('')}"/>`)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" ` +
    `shape-rendering="crispEdges">${paths.join('')}</svg>\n`
  )
}

// Arrondit à un chiffre après la virgule, pour un SVG court.
function round(value) {
  return Math.round(value * 10) / 10
}

// La carte du monde. Reçoit les polygones des terres ; renvoie le SVG.
// Chaque case est « terre » si son centre est sur la terre (cellCenter,
// la même grille que celle des antennes des lieux).
function buildWorldMap(polygons) {
  const pixels = []
  for (let row = 0; row < WORLD_MAP_GRID.rows; row += 1) {
    for (let column = 0; column < WORLD_MAP_GRID.columns; column += 1) {
      const { longitude, latitude } = cellCenter(column, row)
      if (isLand([longitude, latitude], polygons)) {
        pixels.push({ x: column, y: row, color: MAP_COLORS[shadeFor(column, row)] })
      }
    }
  }
  return toSvg(WORLD_MAP_GRID.columns, WORLD_MAP_GRID.rows, pixels, 0.8)
}

// Le fond en pointillé de la carte Atlas (ELS-98, ADR-0027). Reçoit les
// polygones des terres ; renvoie le SVG. Même règle que la carte en
// pixels (le centre de la case est sur la terre), sur la grille fine
// LAND_DOTS_GRID, qui a la même projection et les mêmes bornes.
// Chaque point est un trait de longueur nulle à bouts ronds
// (« M x y h0 », stroke-linecap="round") : un disque, en une dizaine de
// caractères, là où un <circle> en prendrait une trentaine. Le trait est
// noir : seul compte ce qui est dessiné, car le fichier sert de masque
// (mask-image) et la couleur vient du CSS. Aucune couleur écrite ici.
function buildLandDots(polygons) {
  const commands = []
  for (let row = 0; row < LAND_DOTS_GRID.rows; row += 1) {
    for (let column = 0; column < LAND_DOTS_GRID.columns; column += 1) {
      const { longitude, latitude } = cellCenter(column, row, LAND_DOTS_GRID)
      if (isLand([longitude, latitude], polygons)) commands.push(`M${column + 0.5} ${row + 0.5}h0`)
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LAND_DOTS_GRID.columns} ${LAND_DOTS_GRID.rows}" ` +
    `preserveAspectRatio="none"><path stroke="black" stroke-width="0.42" stroke-linecap="round" ` +
    `d="${commands.join('')}"/></svg>\n`
  )
}

// Complète chaque moitié gauche par son miroir. Reçoit les lignes ;
// renvoie les lignes entières.
function mirrorRows(halves) {
  return halves.map((half) => half + [...half].reverse().join(''))
}

// Transforme un dessin en caractères en pixels. Reçoit les lignes et la
// palette (par défaut celle des petits dessins) ; renvoie le SVG. Un
// caractère absent de la palette arrête le script.
function buildSprite(rows, palette = SPRITE_COLORS) {
  const width = rows[0].length
  const pixels = []
  rows.forEach((line, y) => {
    if (line.length !== width) throw new Error(`Ligne ${y} : ${line.length} pixels au lieu de ${width}`)
    ;[...line].forEach((char, x) => {
      if (char === '.') return
      const color = palette[char]
      if (!color) throw new Error(`Couleur inconnue « ${char} » (ligne ${y})`)
      pixels.push({ x, y, color })
    })
  })
  return toSvg(width, rows.length, pixels)
}

// Le logo : des barres verticales centrées, séparées par une colonne vide.
// Ne reçoit rien ; renvoie le SVG.
function buildWaveLogo() {
  const height = Math.max(...WAVE_BARS)
  const pixels = WAVE_BARS.flatMap((barHeight, index) => {
    const top = (height - barHeight) / 2
    return Array.from({ length: barHeight }, (_, i) => ({
      x: index * 2,
      y: top + i,
      // Le pixel du milieu de chaque barre est plus clair : la « lueur ».
      color: i === (barHeight - 1) / 2 && barHeight > 3 ? SPRITE_COLORS.L : SPRITE_COLORS.B,
    }))
  })
  return toSvg(WAVE_BARS.length * 2 - 1, height, pixels)
}

// L'icône de l'onglet (ELS-84) : le logo en onde, en bleu clair, sur un
// carré bleu nuit aux coins coupés (27 × 27 pixels : 1 pixel de marge de
// chaque côté du logo, large de 25). Les barres sont deux fois plus hautes
// que dans le logo (2 × h − 1 : une hauteur impaire reste centrée), pour
// que l'onde se lise encore en 16 × 16. Le carré plein la rend lisible sur
// un onglet clair comme sur un onglet sombre. Ne reçoit rien ; renvoie le
// SVG.
function buildFavicon() {
  const size = 27
  const bars = WAVE_BARS.map((barHeight) => barHeight * 2 - 1)
  const height = Math.max(...bars)
  const top = (size - height) / 2
  const pixels = []
  // Le carré : chaque pixel, sauf les coins (un escalier de 3 pixels qui
  // arrondit le carré, à la manière des pixels du prototype).
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const fromEdgeX = Math.min(x, size - 1 - x)
      const fromEdgeY = Math.min(y, size - 1 - y)
      if (fromEdgeX + fromEdgeY < 2) continue
      pixels.push({ x, y, color: SPRITE_COLORS.D })
    }
  }
  // Les barres du logo, par-dessus, avec leur pixel du milieu plus clair.
  bars.forEach((barHeight, index) => {
    const barTop = top + (height - barHeight) / 2
    for (let i = 0; i < barHeight; i += 1) {
      const isMiddle = i === (barHeight - 1) / 2 && barHeight > 3
      pixels.push({ x: 1 + index * 2, y: barTop + i, color: isMiddle ? SPRITE_COLORS.C : SPRITE_COLORS.w })
    }
  })
  return toSvg(size, size, pixels)
}

// Point d'entrée : lit le GeoJSON donné en argument, écrit les douze SVG :
// la carte du monde, le fond en pointillé de la carte Atlas, l'antenne, le
// logo en onde, le dé, les six drapeaux et l'icône de l'onglet. (L'antenne de la carte, map-antenna.svg, a été
// retirée par ELS-83 : la carte montre le point et ses ondes, en CSS.)
async function main() {
  const geojsonPath = process.argv[2]
  if (!geojsonPath) {
    console.error('Usage : node scripts/build-pixel-art.js chemin/vers/ne_110m_land.geojson')
    process.exit(1)
  }
  const polygons = await readLandPolygons(geojsonPath)
  await mkdir(OUTPUT_DIR, { recursive: true })
  await writeFile(new URL('world-map.svg', OUTPUT_DIR), buildWorldMap(polygons))
  await mkdir(ATLAS_DIR, { recursive: true })
  await writeFile(new URL('land-dots.svg', ATLAS_DIR), buildLandDots(polygons))
  await writeFile(new URL('antenna.svg', OUTPUT_DIR), buildSprite(mirrorRows(ANTENNA_LEFT_HALF)))
  await writeFile(new URL('wave-logo.svg', OUTPUT_DIR), buildWaveLogo())
  await writeFile(new URL('dice.svg', OUTPUT_DIR), buildSprite(DICE.rows, DICE.palette))
  // L'icône de l'onglet va dans web/public/ : Vite la sert telle quelle à
  // l'adresse /favicon.svg, que déclare index.html.
  await writeFile(new URL('../../../public/favicon.svg', OUTPUT_DIR), buildFavicon())
  const flagsDir = new URL('flags/', OUTPUT_DIR)
  await mkdir(flagsDir, { recursive: true })
  for (const [code, { palette, rows }] of Object.entries(FLAGS)) {
    await writeFile(new URL(`${code}.svg`, flagsDir), buildSprite(rows, palette))
  }
  console.log('SVG écrits dans web/src/assets/pixel/ et web/src/assets/atlas/')
}

await main()
