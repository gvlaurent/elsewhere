// Rôle : la carte des écrans de l'interface. Associe chaque adresse à son
// écran, tous placés dans la mise en page commune (Layout). Un nouvel écran
// s'ajoute ici, et dans TabBar.jsx s'il a un onglet (ADR-0006).
//
// React Router lit l'adresse du navigateur et affiche l'écran qui lui
// correspond, sans recharger la page.
import { Route, Routes } from 'react-router'
import { Layout } from './components/Layout.jsx'
import { EntryRoute } from './pages/EntryPage.jsx'
import { AccountPage } from './pages/AccountPage.jsx'
import { LoginPage } from './pages/LoginPage.jsx'
import { NotFoundPage } from './pages/NotFoundPage.jsx'
import { PlacesPage } from './pages/PlacesPage.jsx'
import { RegisterPage } from './pages/RegisterPage.jsx'
import { MomentsPage } from './pages/MomentsPage.jsx'
import { PassportCountryPage } from './pages/PassportCountryPage.jsx'
import { PassportPage } from './pages/PassportPage.jsx'
// ELS-86 : sur ordinateur, /lieux/:id et /lecteur ramènent à /lieux.
// ELS-87 : sur ordinateur, /themes et /themes/:slug ramènent aussi à /lieux.
import { PlaceBoardRoute, PlayerRoute, ThemeRoute, ThemesRoute } from './pages/desktop-redirects.jsx'

// Ne reçoit rien ; renvoie l'écran de l'adresse actuelle.
function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* « / » : l'entrée (ELS-78, ADR-0015 ; ELS-101, ADR-0026 §9). Dans
            la mise en page commune, pour garder le même lecteur après le
            premier son : Layout montre l'antenne seule sur téléphone, et le
            passeport fermé sur ordinateur. Sinon, renvoi vers les lieux. */}
        <Route index element={<EntryRoute />} />
        <Route path="lieux" element={<PlacesPage />} />
        {/* Sur ordinateur, ramène à /lieux avec ce lieu choisi (ELS-86). */}
        <Route path="lieux/:id" element={<PlaceBoardRoute />} />
        <Route path="inscription" element={<RegisterPage />} />
        <Route path="connexion" element={<LoginPage />} />
        <Route path="compte" element={<AccountPage />} />
        {/* Sur ordinateur, ramènent à /lieux, avec ce thème choisi pour
            /themes/:slug (ELS-87). */}
        <Route path="themes" element={<ThemesRoute />} />
        <Route path="themes/:slug" element={<ThemeRoute />} />
        {/* Sur ordinateur, ramène à /lieux : la vue Écoute porte le lecteur. */}
        <Route path="lecteur" element={<PlayerRoute />} />
        {/* Écrans privés de l'historique (F6, ELS-20) : sans compte, ils
            invitent à se connecter (MembersOnly). */}
        <Route path="passeport" element={<PassportPage />} />
        <Route path="passeport/:countryCode" element={<PassportCountryPage />} />
        <Route path="moments" element={<MomentsPage />} />
        {/* « * » attrape toute adresse qui n'a pas d'écran. */}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

export default App
