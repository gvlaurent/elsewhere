// Tests de la ligne de station (composant « Ligne station » des maquettes) :
// le nom, le lieu s'il est donné, et le titre ou « titre indisponible ».
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StationRow } from './StationRow.jsx'

describe('StationRow', () => {
  it('montre le nom, le lieu et le titre en cours', () => {
    render(<StationRow station={{ id: 1, name: 'Joy FM', title: 'Amakye Dede – Iron Boy', placeName: 'Accra', countryName: 'Ghana' }} />)

    expect(screen.getByText('Joy FM · Accra')).toBeInTheDocument()
    expect(screen.getByText('Amakye Dede – Iron Boy')).toBeInTheDocument()
    expect(screen.queryByText('Titre indisponible')).not.toBeInTheDocument()
  })

  it('écrit « Titre indisponible » en toutes lettres quand le titre est null', () => {
    render(<StationRow station={{ id: 2, name: 'Cool FM', title: null }} />)

    // Sans lieu (tableau d'un seul lieu, ELS-23), le nom seul.
    expect(screen.getByText('Cool FM')).toBeInTheDocument()
    expect(screen.getByText('Titre indisponible')).toBeInTheDocument()
  })
})
