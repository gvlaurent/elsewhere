// Rôle : vérifie les jetons de design de la refonte Atlas (ELS-96), posés
// dans atlas-tokens.css. Le test lit le fichier CSS comme du texte : jsdom
// ne calcule pas les feuilles de style importées, et ce qu'on veut garantir
// est justement le contenu du fichier (noms, valeurs, polices).
// Il calcule aussi le contraste de chaque couple texte/fond prévu par les
// maquettes Atlas, avec la formule des WCAG (au moins 4,5:1 pour du texte).
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const SRC_DIR = dirname(fileURLToPath(import.meta.url))
const TOKENS_CSS = readFileSync(join(SRC_DIR, 'atlas-tokens.css'), 'utf8')
const INDEX_CSS = readFileSync(join(SRC_DIR, 'index.css'), 'utf8')
const MAIN_JSX = readFileSync(join(SRC_DIR, 'main.jsx'), 'utf8')

// Les couleurs du ticket ELS-96, nom par nom, plus le magenta foncé du
// texte de « Tamponner ce moment » (maquette Atlas, ajouté par ELS-100).
const ATLAS_COLORS = {
  '--papier': '#eef2f4',
  '--encre': '#10343f',
  '--encre-claire': '#4e6a73',
  '--trait': '#c9d5da',
  '--pointille-carte': '#8fa5b0',
  '--page-passeport': '#f2f6f7',
  '--texte-colonne-2': '#bfd3d9',
  '--bordure-colonne': '#2d5764',
  '--tampon-magenta': '#c2245e',
  '--tampon-magenta-texte': '#a81e50',
  '--tampon-rose': '#ff8fb3',
  '--tampon-ciel': '#9fd0dc',
  '--tampon-ocre': '#f2c94c',
}

// Les couples texte/fond prévus par le ticket ELS-96 (colonne « Usage »)
// et relevés dans les maquettes docs/design/atlas/ecran-principal.html (carte et
// colonne, ordinateur) et telephone-ecoute.html (tiroir, téléphone), avec
// seulement les couleurs des jetons.
const TEXT_PAIRS = [
  ['--encre', '--papier', 'texte sur la carte'],
  ['--encre-claire', '--papier', 'texte secondaire sur la carte, dont le message sous la recherche (ELS-99)'],
  ['--tampon-magenta', '--papier', 'ville sélectionnée sur la carte'],
  ['--encre', '--page-passeport', 'texte sur une carte claire de la colonne'],
  ['--encre-claire', '--page-passeport', 'texte secondaire sur une carte claire'],
  ['--page-passeport', '--encre', 'texte de la colonne'],
  ['--texte-colonne-2', '--encre', 'texte secondaire de la colonne'],
  ['--tampon-rose', '--encre', 'tampon rose dans la colonne'],
  ['--tampon-ciel', '--encre', 'lien et tampon ciel dans la colonne'],
  ['--tampon-ocre', '--encre', 'tampon ocre dans la colonne'],
  ['--encre', '--tampon-rose', 'texte du bouton principal'],
  ['--page-passeport', '--bordure-colonne', 'texte sur un séparateur de la colonne'],
  ['--page-passeport', '--tampon-magenta', 'pastille « En direct » de la vue Écoute (ELS-100)'],
  ['--tampon-magenta-texte', '--page-passeport', 'texte de « Tamponner ce moment » (ELS-100)'],
]

/**
 * Lit les variables CSS du premier bloc `:root { … }` d'une feuille.
 * Reçoit le texte CSS ; renvoie un objet { '--nom': 'valeur' }.
 */
function readRootVariables(css) {
  // Retire d'abord les commentaires : le bloc s'arrête alors à la première
  // accolade fermante, quelle que soit la mise en forme (un bloc :root ne
  // contient jamais d'accolade).
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const root = withoutComments.match(/:root\s*\{([^}]*)\}/)
  if (!root) return {}
  const body = root[1]
  return Object.fromEntries(
    [...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [
      name,
      value.trim(),
    ]),
  )
}

/**
 * Luminance relative d'une couleur, selon les WCAG 2.
 * Reçoit une couleur « #rrggbb » ; renvoie un nombre entre 0 (noir) et 1.
 */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/**
 * Rapport de contraste entre deux couleurs (de 1:1 à 21:1).
 * Reçoit deux « #rrggbb » ; renvoie le rapport, plus clair sur plus foncé.
 */
function contrastRatio(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

/**
 * Liste les feuilles de style d'un dossier et de ses sous-dossiers, pour
 * chercher où les polices sont déclarées.
 * Reçoit le chemin absolu d'un dossier ; renvoie le tableau des chemins
 * absolus de ses fichiers .css.
 */
function listCssFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return listCssFiles(path)
    return entry.name.endsWith('.css') ? [path] : []
  })
}

describe('jetons de design Atlas (ELS-96)', () => {
  const variables = readRootVariables(TOKENS_CSS)

  it.each(Object.entries(ATLAS_COLORS))('définit %s = %s', (name, value) => {
    expect(variables[name]?.toLowerCase()).toBe(value)
  })

  it('définit les deux polices, avec des polices de secours', () => {
    expect(variables['--police-titre']).toMatch(/^'Big Shoulders Display',.+sans-serif$/)
    expect(variables['--police-texte']).toMatch(/^'Libre Franklin',.+sans-serif$/)
  })

  it.each(TEXT_PAIRS)('%s sur %s (%s) atteint 4,5:1', (text, background) => {
    const ratio = contrastRatio(ATLAS_COLORS[text], ATLAS_COLORS[background])
    expect(ratio).toBeGreaterThanOrEqual(4.5)
  })

  it('calcule le contraste comme les WCAG (noir sur blanc = 21:1)', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#10343f', '#eef2f4')).toBeCloseTo(11.76, 2)
  })
})

describe('polices auto-hébergées (ELS-96)', () => {
  const faces = [...TOKENS_CSS.matchAll(/@font-face\s*\{([\s\S]*?)\}/g)].map((m) => m[1])

  it('déclare chaque police une seule fois par jeu de caractères', () => {
    const keys = faces.map((face) => {
      const family = face.match(/font-family:\s*'([^']+)'/)[1]
      const file = face.match(/url\('([^']+)'\)/)[1]
      return `${family} ${file}`
    })
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys.filter((k) => k.startsWith('Big Shoulders Display'))).toHaveLength(2)
    expect(keys.filter((k) => k.startsWith('Libre Franklin'))).toHaveLength(2)
  })

  it('couvre les graisses du ticket : 600 à 800, puis 400 à 600', () => {
    for (const face of faces) {
      const weight = face.match(/font-weight:\s*([\d ]+);/)[1].trim()
      expect(weight).toBe(face.includes('Big Shoulders') ? '600 800' : '400 600')
      expect(face).toMatch(/font-display:\s*swap;/)
    }
  })

  it('sert des fichiers du dépôt, présents, sans appel à un autre site', () => {
    for (const face of faces) {
      const file = face.match(/url\('([^']+)'\)/)[1]
      expect(file).toMatch(/^\.\/assets\/fonts\/[\w-]+\.woff2$/)
      expect(existsSync(resolve(SRC_DIR, file))).toBe(true)
    }
    expect(TOKENS_CSS).not.toMatch(/https?:\/\//)
  })

  it('charge les polices une seule fois : un seul fichier CSS les déclare', () => {
    const declaring = listCssFiles(SRC_DIR).filter((path) =>
      readFileSync(path, 'utf8').includes('@font-face'),
    )
    expect(declaring).toEqual([join(SRC_DIR, 'atlas-tokens.css')])
    expect(MAIN_JSX.match(/import '\.\/atlas-tokens\.css'/g)).toHaveLength(1)
  })
})

describe('focus visible commun (ELS-96)', () => {
  it('trace un contour de 2 px, décalé de 2 px, sur tout élément au clavier', () => {
    const rule = INDEX_CSS.match(/\n:focus-visible\s*\{([^}]*)\}/)
    expect(rule).not.toBeNull()
    expect(rule[1]).toMatch(/outline:\s*2px solid /)
    expect(rule[1]).toMatch(/outline-offset:\s*2px;/)
  })
})
