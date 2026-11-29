// Tests du drapeau en pixels (ELS-78, ADR-0015) : un drapeau dessiné pour
// chacun des six pays des lieux de départ, et la petite antenne pour tout
// autre pays : jamais un faux drapeau.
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
  // Une couleur officielle propre à chaque drapeau (palette de
  // web/scripts/build-pixel-art.js). Vite glisse les petits SVG dans
  // l'adresse de l'image (data:) : on y cherche cette couleur.
  it.each([
    ['CO', '#003893'],
    ['GH', '#006b3f'],
    ['NG', '#008751'],
    ['PT', '#046a38'],
    ['SN', '#00853f'],
    ['TR', '#e30a17'],
  ])('affiche le drapeau dessiné du pays %s', (code, color) => {
    const image = renderedImage(<PixelFlag countryCode={code} size={32} />)

    expect(image).toHaveClass('pixel-flag')
    expect(image).toHaveAttribute('data-country-code', code)
    expect(decodeURIComponent(image.getAttribute('src'))).toContain(color)
    // Décoratif : le nom du pays est toujours écrit à côté.
    expect(image).toHaveAttribute('alt', '')
  })

  it.each([
    ['un pays sans drapeau dessiné', 'FR'],
    ['un code absent', undefined],
    ['un code vide', ''],
  ])('affiche la petite antenne pour %s, jamais un faux drapeau', (_label, code) => {
    const image = renderedImage(<PixelFlag countryCode={code} size={32} />)

    expect(image).toHaveClass('pixel-antenna')
    expect(image).not.toHaveClass('pixel-flag')
    expect(image).toHaveAttribute('alt', '')
  })
})
