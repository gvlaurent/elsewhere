// Rôle : la mise en page commune à tous les écrans, mobile d'abord : une
// colonne de la largeur d'un téléphone (390 px dans les maquettes), le
// contenu de l'écran au-dessus, la barre d'onglets en bas.
// Le lecteur commun (ELS-25) entoure le tout : il reste en place d'un
// écran à l'autre, et son mini-lecteur s'affiche au-dessus des onglets.
import { Outlet } from 'react-router'
import { PlayerProvider } from '../player/PlayerProvider.jsx'
import { MiniPlayer } from './MiniPlayer.jsx'
import { TabBar } from './TabBar.jsx'

// Ne reçoit rien. <Outlet /> est l'emplacement où React Router place l'écran
// de l'adresse actuelle (voir App.jsx).
export function Layout() {
  return (
    <PlayerProvider>
      <div className="app-shell">
        <main className="screen">
          <Outlet />
        </main>
        <MiniPlayer />
        <TabBar />
      </div>
    </PlayerProvider>
  )
}
