// Tests de la ligne de station (composant « ligne de station » des
// maquettes) : titre en cours ou « titre non transmis par la radio », lieu seulement
// s'il est fourni, bouton de lecture (ELS-25).
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { placeEntry } from '../player/entry-list.js'
import { PlayerProvider } from '../player/PlayerProvider.jsx'
import { stubAudio, theAudio } from '../test-utils.jsx'
import { StationRow } from './StationRow.jsx'

// Affiche une ligne dans une liste, comme sur les écrans, dans le lecteur
// commun. Reçoit la station et, en option, la liste d'entrée.
function renderRow(station, entry) {
  return render(
    <PlayerProvider>
      <ul>
        <StationRow station={station} entry={entry} />
      </ul>
    </PlayerProvider>,
  )
}

const DAKAR = { id: 3, name: 'Dakar', countryName: 'Sénégal', timezone: 'Africa/Dakar' }
const TERANGA = { id: 1, name: 'Radio Teranga', streamUrl: 'https://teranga.example/live', title: null }

describe('StationRow', () => {
  it('montre le nom et le titre en cours', () => {
    renderRow({ id: 1, name: 'Radio Teranga', title: "Youssou N'Dour – Birima" })

    expect(screen.getByText('Radio Teranga')).toBeInTheDocument()
    expect(screen.getByText("Youssou N'Dour – Birima")).toBeInTheDocument()
    expect(screen.queryByText('Titre non transmis par la radio')).not.toBeInTheDocument()
  })

  it('écrit « Titre non transmis par la radio » quand le titre manque, sans rien inventer', () => {
    renderRow({ id: 2, name: 'Sabar FM', title: null })

    expect(screen.getByText('Titre non transmis par la radio')).toBeInTheDocument()
  })

  it("n'affiche le lieu que s'il est fourni", () => {
    const { unmount } = renderRow({ id: 3, name: 'Joy FM', title: null })
    expect(screen.queryByText(/Ghana/)).not.toBeInTheDocument()
    unmount()

    renderRow({ id: 3, name: 'Joy FM', title: null, placeName: 'Accra', countryName: 'Ghana' })
    expect(screen.getByText('Accra, Ghana')).toBeInTheDocument()
  })

  it("sans liste d'entrée, ne propose aucun bouton de lecture", () => {
    renderRow({ id: 1, name: 'Radio Teranga', title: null })

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it("rien ne joue avant le toucher, puis le bouton lance le flux de la station pendant le clic", async () => {
    const { play } = stubAudio()
    const user = userEvent.setup()
    renderRow(TERANGA, placeEntry(DAKAR, [TERANGA]))
    expect(play).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Écouter Radio Teranga' }))

    expect(play).toHaveBeenCalledOnce()
    expect(theAudio()).toHaveAttribute('src', 'https://teranga.example/live')
    // Le bouton dit maintenant ce qu'il fera : mettre en pause.
    expect(screen.getByRole('button', { name: 'Mettre en pause Radio Teranga' })).toBeInTheDocument()
  })

  it('remet la station en pause au second toucher, en gardant la source (ELS-76)', async () => {
    const { pause } = stubAudio()
    const user = userEvent.setup()
    renderRow(TERANGA, placeEntry(DAKAR, [TERANGA]))

    await user.click(screen.getByRole('button', { name: 'Écouter Radio Teranga' }))
    await user.click(screen.getByRole('button', { name: 'Mettre en pause Radio Teranga' }))

    expect(screen.getByRole('button', { name: 'Écouter Radio Teranga' })).toBeInTheDocument()
    expect(pause).toHaveBeenCalled()
    // Sans source, Chrome sur Android retirerait les commandes de l'écran verrouillé.
    expect(theAudio()).toHaveAttribute('src', 'https://teranga.example/live')
  })
})
