// Tests du tampon (ELS-103) : nom de la ville, date en petit, drapeau en
// pixels, dessin stable tiré de sa clé, et un vrai bouton quand on peut le
// choisir.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { stampStyle } from '../passport/stamp-style.js'
import { flagOf } from '../test-utils.jsx'
import { Stamp } from './Stamp.jsx'

describe('Stamp', () => {
  it('montre la ville, la date avec son heure lisible par une machine, et le drapeau du pays', () => {
    const { container } = render(
      <Stamp stampKey="SN:Dakar" name="Dakar" detail="30 nov., 22 h 05" dateTime="2026-11-30T22:05:00" countryCode="SN" />,
    )
    expect(screen.getByText('Dakar')).toBeInTheDocument()
    expect(screen.getByText('30 nov., 22 h 05').closest('time')).toHaveAttribute('dateTime', '2026-11-30T22:05:00')
    expect(flagOf(container)).toBe('SN')
    // Sans action, ce n'est pas un bouton.
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('son dessin vient de sa clé : forme, trait, couleur et angle, identiques d’un affichage à l’autre', () => {
    const style = stampStyle('SN:Dakar')
    const first = render(<Stamp stampKey="SN:Dakar" name="Dakar" detail="hier" />).container.firstChild
    const second = render(<Stamp stampKey="SN:Dakar" name="Dakar" detail="hier" />).container.firstChild
    expect(first).toHaveClass('stamp', `stamp--${style.shape}`, `stamp--${style.line}`, `stamp--${style.color}`)
    expect(first.style.getPropertyValue('--stamp-angle')).toBe(`${style.angle}deg`)
    expect(second.className).toBe(first.className)
    expect(second.getAttribute('style')).toBe(first.getAttribute('style'))
  })

  it('avec une action, c’est un vrai bouton, dont le nom commence par la ville et dit ce qu’il fait', async () => {
    const onSelect = vi.fn()
    render(<Stamp stampKey="SN:Dakar" name="Dakar" detail="30 nov., 22 h 05" onSelect={onSelect} actionLabel="choisir sur la carte" />)
    const button = screen.getByRole('button', { name: 'Dakar, 30 nov., 22 h 05 : choisir sur la carte' })
    await userEvent.setup().click(button)
    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it('avec une action mais sans actionLabel : un texte par défaut, jamais « undefined » dans le nom', () => {
    render(<Stamp stampKey="SN:Dakar" name="Dakar" detail="30 nov., 22 h 05" onSelect={() => {}} />)
    const button = screen.getByRole('button', { name: 'Dakar, 30 nov., 22 h 05 : choisir' })
    expect(button.getAttribute('aria-label')).not.toMatch(/undefined/)
  })

  it('une note en petit (« En attente », « Plus sur la carte ») s’affiche et entre dans le nom du bouton', () => {
    render(<Stamp stampKey="SN:Dakar" name="Dakar" detail="30 nov., 22 h 05" note="En attente" onSelect={() => {}} actionLabel="choisir sur la carte" />)
    expect(screen.getByText('En attente')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Dakar, 30 nov., 22 h 05, En attente : choisir sur la carte' })).toBeInTheDocument()
  })

  it('sans action, le tampon est marqué comme non cliquable (classe dédiée), sans bouton', () => {
    const { container } = render(<Stamp stampKey="PE:Lima" name="Lima" detail="hier" note="Plus sur la carte" />)
    expect(container.firstChild).toHaveClass('stamp--static')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.getByText('Plus sur la carte')).toBeInTheDocument()
  })
})
