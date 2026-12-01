// Tests de la carte du titre en cours (ELS-25, ELS-73) : sans titre, elle
// écrit « Titre non transmis par la radio » et une raison qui dit ce que l'on sait
// vraiment. Avant la première réponse de l'API, on ne sait rien : la carte
// cherche, elle n'accuse pas la radio.
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { NowPlayingTitle } from './NowPlayingTitle.jsx'

describe('NowPlayingTitle', () => {
  it("en attente de la première réponse : « Recherche du titre… », annoncé poliment, sans accuser la radio", () => {
    render(<NowPlayingTitle nowPlaying={null} isPlaying />)

    expect(screen.getByText('Titre non transmis par la radio')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Recherche du titre…')
    expect(screen.queryByText(/ne transmet pas/)).not.toBeInTheDocument()
  })

  it('réponse sans titre : la radio ne transmet pas de titre lisible', () => {
    render(<NowPlayingTitle nowPlaying={{ title: null, readAt: null }} isPlaying />)

    expect(screen.getByText('Titre non transmis par la radio')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Cette radio ne transmet pas de titre lisible en ce moment.')
  })

  it("appel en échec : le relevé a échoué, la radio n'est pas accusée", () => {
    render(<NowPlayingTitle nowPlaying={{ title: null, readAt: null, failed: true }} isPlaying />)

    expect(screen.getByRole('status')).toHaveTextContent("Le titre n'a pas pu être relevé.")
  })

  it("radio à l'arrêt : le titre s'affiche pendant l'écoute", () => {
    render(<NowPlayingTitle nowPlaying={null} isPlaying={false} />)

    expect(screen.getByRole('status')).toHaveTextContent('Le titre en cours s’affiche pendant l’écoute.')
  })
})
