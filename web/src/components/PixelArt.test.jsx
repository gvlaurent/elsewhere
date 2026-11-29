// Tests du drapeau en pixels (ELS-78, ADR-0015 ; tous les pays depuis
// ELS-85, ADR-0020) : un pays qui a un drapeau dans web/public/flags/ le
// montre, chargé à son adresse /flags/<code>.svg ; tout autre code donne la
// petite antenne : jamais un faux drapeau, ni une image cassée.
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PixelFlag } from './PixelArt.jsx'

// Renvoie la seule image affichée par le composant.
function renderedImage(ui) {
  const { container } = render(ui)
  const images = container.querySelectorAll('img')
  expect(images).toHaveLength(1)
  return images[0]
}

describe('Drapeau en pixels', () => {
  // Un pays dessiné à la main (Nigeria), deux pays tirés de flag-icons
  // (France, Japon) : le même chemin pour tous, un fichier par pays.
  it.each([
    ['NG', '/flags/ng.svg'],
    ['FR', '/flags/fr.svg'],
    ['jp', '/flags/jp.svg'],
  ])('affiche le drapeau du pays %s depuis son fichier', (code, url) => {
    const image = renderedImage(<PixelFlag countryCode={code} size={32} />)

    expect(image).toHaveClass('pixel-flag')
    expect(image).toHaveAttribute('data-country-code', code.toUpperCase())
    expect(image).toHaveAttribute('src', url)
    // Chargé seulement quand il approche de l'écran : une liste de 200
    // lieux ne demande pas 200 fichiers d'un coup.
    expect(image).toHaveAttribute('loading', 'lazy')
    // Décoratif : le nom du pays est toujours écrit à côté.
    expect(image).toHaveAttribute('alt', '')
    expect(image).toHaveAttribute('width', '32')
    expect(image).toHaveAttribute('height', '21')
  })

  it.each([
    ['un code sans drapeau dans la source (Kosovo)', 'XK'],
    ['un code inconnu', 'ZZ'],
    ['un code mal formé', '../x'],
    ['un code absent', undefined],
    ['un code vide', ''],
  ])('affiche la petite antenne pour %s, jamais un faux drapeau', (_label, code) => {
    const image = renderedImage(<PixelFlag countryCode={code} size={32} />)

    expect(image).toHaveClass('pixel-antenna')
    expect(image).not.toHaveClass('pixel-flag')
    expect(image).toHaveAttribute('alt', '')
  })
})
