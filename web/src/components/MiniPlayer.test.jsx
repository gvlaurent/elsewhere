// Tests du mini-lecteur du téléphone (ELS-25). Sur ordinateur, la colonne
// passeport a le sien (PassportMiniPlayer, testé dans AtlasShell.test.jsx).
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderApp, stubApi, stubAudio, theAudio } from '../test-utils.jsx'

const DAKAR_BOARD = {
  place: { id: 3, name: 'Dakar', countryCode: 'SN', countryName: 'Sénégal', timezone: 'Africa/Dakar' },
  stations: [
    { id: 1, name: 'Radio Teranga', streamUrl: 'https://teranga.example/live', homepageUrl: null, title: null },
    { id: 2, name: 'Sabar FM', streamUrl: 'https://sabar.example/live', homepageUrl: null, title: null },
  ],
}

const SOLO_BOARD = {
  place: { id: 4, name: 'Accra', countryCode: 'GH', countryName: 'Ghana', timezone: 'Africa/Accra' },
  stations: [{ id: 9, name: 'Joy FM', streamUrl: 'https://joy.example/live', homepageUrl: null, title: null }],
}

// Réponse de la route du titre en cours (contrat commun avec ELS-71).
function nowPlaying(stationId, title) {
  return { status: 200, body: { stationId, title, readAt: title ? new Date().toISOString() : null } }
}

describe('Mini-lecteur du téléphone', () => {
  it('montre la station et le titre transmis, mène au lecteur, et suit le passage à la radio suivante', async () => {
    stubAudio()
    stubApi({
      'GET /places/3/stations': { status: 200, body: DAKAR_BOARD },
      'GET /stations/1/now-playing': nowPlaying(1, "Youssou N'Dour – Birima"),
      'GET /stations/2/now-playing': nowPlaying(2, null),
    })
    const user = userEvent.setup()
    renderApp('/lieux/3')

    await user.click(await screen.findByRole('button', { name: 'Écouter Radio Teranga' }))
    fireEvent(theAudio(), new Event('playing'))
    const bar = screen.getByRole('region', { name: 'Mini-lecteur' })
    expect(within(bar).getByText('Radio Teranga')).toBeInTheDocument()
    expect(await within(bar).findByText("Youssou N'Dour – Birima")).toBeInTheDocument()
    // Un seul lien, vers le lecteur : la ligne de la station entière.
    expect(within(bar).getAllByRole('link')).toHaveLength(1)
    expect(within(bar).getByRole('link')).toHaveAttribute('href', '/lecteur')

    // Pas de « Radio suivante » dans le mini-lecteur : elle est sur l'écran
    // Lecteur. On passe à la radio suivante depuis lui.
    expect(within(bar).queryByRole('button', { name: 'Radio suivante' })).not.toBeInTheDocument()
    await user.click(within(bar).getByRole('link'))
    await user.click(await screen.findByRole('button', { name: 'Radio suivante' }))
    expect(theAudio()).toHaveAttribute('src', 'https://sabar.example/live')
    await user.click(screen.getByRole('link', { name: /Dakar/ }))
    // De retour sur le tableau du lieu, le mini-lecteur montre Sabar FM.
    const newBar = await screen.findByRole('region', { name: 'Mini-lecteur' })
    expect(await within(newBar).findByText('Sabar FM')).toBeInTheDocument()
    // Sabar FM ne transmet pas de titre : jamais l'ancien, jamais un faux.
    fireEvent(theAudio(), new Event('playing'))
    expect(await within(newBar).findByText('Titre non transmis par la radio')).toBeInTheDocument()
    expect(within(newBar).queryByText("Youssou N'Dour – Birima")).not.toBeInTheDocument()
  })

  it('se place après le contenu dans l’ordre de lecture', async () => {
    stubAudio()
    stubApi({
      'GET /places/4/stations': { status: 200, body: SOLO_BOARD },
      'GET /stations/9/now-playing': nowPlaying(9, null),
    })
    const user = userEvent.setup()
    renderApp('/lieux/4')

    await user.click(await screen.findByRole('button', { name: 'Écouter Joy FM' }))
    const bar = screen.getByRole('region', { name: 'Mini-lecteur' })
    expect(screen.getByRole('main').compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})
