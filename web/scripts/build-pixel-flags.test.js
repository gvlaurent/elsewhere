// Tests du script des drapeaux en pixels (ELS-85, ADR-0020). Le script est
// lancé sur un petit extrait fabriqué ici, dans un dossier temporaire :
// trois drapeaux de pays (« aa », « bb », et « co », un des six dessinés à
// la main), un drapeau de région (« aa-xy ») et un code spécial (« un »).
// Ces faux drapeaux sont écrits pour le test, au format de flag-icons
// (viewBox 640 × 480) : aucun téléchargement.
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FLAG_HEIGHT, FLAG_WIDTH, HANDMADE_CODES, buildFlags, selectCodes } from './build-pixel-flags.js'

// Trois bandes verticales égales : bleu, blanc, rouge.
const TRICOLOR_SVG = `<svg xmlns="http://www.w3.org/2000/svg" id="flag-icons-aa" viewBox="0 0 640 480">
  <path fill="#0055a4" d="M0 0h213.3v480H0z"/>
  <path fill="#fff" d="M213.3 0h213.4v480H213.3z"/>
  <path fill="#ef4135" d="M426.7 0H640v480H426.7z"/>
</svg>`

// Fond vert et grand disque rouge au centre, avec un dégradé sur le bord :
// le rendu doit tout de même ne garder qu'une couleur par case.
const DISC_SVG = `<svg xmlns="http://www.w3.org/2000/svg" id="flag-icons-bb" viewBox="0 0 640 480">
  <defs><radialGradient id="g"><stop offset="0" stop-color="#f42a41"/><stop offset="1" stop-color="#a00"/></radialGradient></defs>
  <path fill="#006a4e" d="M0 0h640v480H0z"/>
  <circle cx="320" cy="240" r="140" fill="url(#g)"/>
</svg>`

// Un faux drapeau de la Colombie, tout noir : s'il était utilisé, il
// écraserait le vrai dessin fait à la main.
const FAKE_CO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480"><path fill="#000" d="M0 0h640v480H0z"/></svg>`

// L'index des drapeaux, au format du country.json de flag-icons.
const COUNTRY_JSON = [
  { code: 'aa', name: 'Pays A', iso: true },
  { code: 'bb', name: 'Pays B', iso: true },
  { code: 'co', name: 'Colombia', iso: true },
  { code: 'aa-xy', name: 'Région XY', iso: false },
  { code: 'un', name: 'United Nations', iso: false },
  // Un code ISO annoncé, mais dont le fichier manque : pas de drapeau.
  { code: 'cc', name: 'Pays C', iso: true },
]

const LICENSE_TEXT = 'The MIT License (MIT)\n\nCopyright (c) 2013 Test Author\n'

let workDir
let paths

// Fabrique, avant chaque test, un faux paquet flag-icons, un dossier des
// dessins faits à la main et un dossier de sortie, tous temporaires.
beforeEach(async () => {
  workDir = await mkdtemp(join(tmpdir(), 'els-85-'))
  paths = {
    sourceDir: join(workDir, 'flag-icons'),
    handmadeDir: join(workDir, 'handmade'),
    outputDir: join(workDir, 'public-flags'),
    codesModulePath: join(workDir, 'flag-codes.js'),
  }
  await mkdir(join(paths.sourceDir, 'flags', '4x3'), { recursive: true })
  await mkdir(paths.handmadeDir, { recursive: true })
  await writeFile(join(paths.sourceDir, 'country.json'), JSON.stringify(COUNTRY_JSON))
  await writeFile(join(paths.sourceDir, 'LICENSE'), LICENSE_TEXT)
  await writeFile(join(paths.sourceDir, 'package.json'), JSON.stringify({ name: 'flag-icons', version: '9.9.9' }))
  await writeFile(join(paths.sourceDir, 'flags', '4x3', 'aa.svg'), TRICOLOR_SVG)
  await writeFile(join(paths.sourceDir, 'flags', '4x3', 'bb.svg'), DISC_SVG)
  await writeFile(join(paths.sourceDir, 'flags', '4x3', 'co.svg'), FAKE_CO_SVG)
  await writeFile(join(paths.sourceDir, 'flags', '4x3', 'aa-xy.svg'), TRICOLOR_SVG)
  await writeFile(join(paths.sourceDir, 'flags', '4x3', 'un.svg'), TRICOLOR_SVG)
  // Les six dessins faits à la main, réduits ici à un contenu reconnaissable.
  for (const code of HANDMADE_CODES) {
    await writeFile(join(paths.handmadeDir, `${code}.svg`), `<svg data-handmade="${code}"/>\n`)
  }
})

afterEach(async () => {
  await rm(workDir, { recursive: true, force: true })
})

// Relit un SVG produit et le remet en grille : pour chaque pixel, la liste
// des couleurs qui le peignent. Reçoit le texte du SVG ; renvoie
// { width, height, cells } (cells[y][x] : tableau de couleurs).
function readPixelGrid(svg) {
  const [, width, height] = svg.match(/viewBox="0 0 (\d+) (\d+)"/).map(Number)
  const cells = Array.from({ length: height }, () => Array.from({ length: width }, () => []))
  for (const [, color, d] of svg.matchAll(/<path fill="(#[0-9a-f]{6})" d="([^"]+)"\/>/g)) {
    for (const [, x, y, run] of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
      for (let i = 0; i < Number(run); i += 1) cells[Number(y)][Number(x) + i].push(color)
    }
  }
  return { width, height, cells }
}

describe('Choix des codes', () => {
  it('garde les codes de pays ISO à deux lettres et liste ce qui est écarté', () => {
    const { kept, excluded } = selectCodes(COUNTRY_JSON, ['aa', 'bb', 'co', 'aa-xy', 'un'])

    expect(kept).toEqual(['aa', 'bb', 'co'])
    expect(excluded).toEqual([
      { code: 'aa-xy', name: 'Région XY', reason: 'région ou code spécial' },
      { code: 'cc', name: 'Pays C', reason: 'fichier absent de la source' },
      { code: 'un', name: 'United Nations', reason: 'région ou code spécial' },
    ])
  })
})

describe('Script des drapeaux en pixels', () => {
  it('écrit un drapeau de 18 × 12 pixels par pays, une seule couleur par pixel, sans trou', async () => {
    await buildFlags(paths)

    for (const code of ['aa', 'bb']) {
      const svg = await readFile(join(paths.outputDir, `${code}.svg`), 'utf8')
      expect(svg).toContain('shape-rendering="crispEdges"')
      const { width, height, cells } = readPixelGrid(svg)
      expect([width, height]).toEqual([FLAG_WIDTH, FLAG_HEIGHT])
      for (const row of cells) {
        for (const colors of row) expect(colors).toHaveLength(1)
      }
    }
  })

  it('garde les couleurs et les formes de la source', async () => {
    await buildFlags(paths)

    const tricolor = readPixelGrid(await readFile(join(paths.outputDir, 'aa.svg'), 'utf8')).cells
    // Trois bandes de 6 colonnes, sur toutes les lignes.
    for (const row of tricolor) {
      expect(row.flat()).toEqual([...Array(6).fill('#0055a4'), ...Array(6).fill('#ffffff'), ...Array(6).fill('#ef4135')])
    }

    const disc = readPixelGrid(await readFile(join(paths.outputDir, 'bb.svg'), 'utf8')).cells
    // Le coin reste vert ; le centre est pris dans le disque, pas dans le vert.
    expect(disc[0][0]).toEqual(['#006a4e'])
    expect(disc[6][9][0]).not.toBe('#006a4e')
  })

  it('ne remplace jamais les six drapeaux faits à la main : il les recopie tels quels', async () => {
    await buildFlags(paths)

    for (const code of HANDMADE_CODES) {
      expect(await readFile(join(paths.outputDir, `${code}.svg`), 'utf8')).toBe(`<svg data-handmade="${code}"/>\n`)
    }
  })

  it('écarte les régions et les codes spéciaux, et ne fabrique aucun drapeau absent de la source', async () => {
    await buildFlags(paths)

    const files = (await readdir(paths.outputDir)).sort()
    expect(files).toEqual(['LICENSE', 'aa.svg', 'bb.svg', ...HANDMADE_CODES.map((code) => `${code}.svg`)].sort())
  })

  it('écrit la liste des codes qui ont un drapeau, et la licence de la source avec sa mention', async () => {
    await buildFlags(paths)

    const codesModule = await readFile(paths.codesModulePath, 'utf8')
    const codes = JSON.parse(codesModule.match(/Object\.freeze\((\[.*\])\)/s)[1])
    expect(codes).toEqual(['aa', 'bb', 'co', 'gh', 'ng', 'pt', 'sn', 'tr'])

    const license = await readFile(join(paths.outputDir, 'LICENSE'), 'utf8')
    expect(license).toContain('flag-icons 9.9.9')
    expect(license).toContain(LICENSE_TEXT)
  })
})
