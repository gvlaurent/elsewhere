// Rôle : écran des thèmes (maquette 03, F2, ELS-24). La liste fermée des
// thèmes, chacun avec son nombre de radios ; un thème vide reste visible,
// sa page dira honnêtement qu'il n'a pas de radio. On affiche le nombre de
// radios du thème, sans prétendre qu'elles le jouent en ce moment.
//
// Depuis ELS-110, le téléphone n'a plus de barre d'onglets : on arrive ici
// par « Écouter par thème » de la liste des lieux, et « ← Lieux » y
// ramène. La recherche et les thèmes flottants viendront avec ELS-112.
import { Link } from 'react-router'
import { getThemes } from '../api/themes-api.js'
import { useApiData } from '../hooks/use-api-data.js'
import { Icon } from '../components/Icon.jsx'
import { LoadError } from '../components/LoadError.jsx'

// Ne reçoit rien ; renvoie l'écran des thèmes.
export function ThemesPage() {
  const themes = useApiData(getThemes)

  return (
    <>
      <Link className="back-link back-link--anchor" to="/lieux">
        <Icon name="back" />
        Lieux
      </Link>
      <header className="screen-header">
        <h1>Thèmes</h1>
        <p className="lead">Une liste fermée, choisie par les curateurs. Les radios de plusieurs lieux s'y mélangent.</p>
      </header>

      {themes.status === 'loading' && <p role="status">Chargement…</p>}
      {themes.status === 'error' && <LoadError error={themes.error} onRetry={themes.retry} />}
      {themes.status === 'success' && (
        <section className="section">
          <h2 id="all-themes">Tous les thèmes</h2>
          <ul className="chip-list" aria-labelledby="all-themes">
            {themes.data.map((theme) => (
              <li key={theme.slug}>
                {/* Pas d'aria-label : le nom accessible reste le texte
                    visible (« Highlife · 11 »), pour qu'une commande vocale
                    le retrouve (RGAA 6.1). La note sous la liste dit ce que
                    compte le nombre. */}
                <Link className="chip" to={`/themes/${theme.slug}`}>
                  {theme.name} · {theme.stationCount}
                </Link>
              </li>
            ))}
          </ul>
          <p className="note">
            <Icon name="info" size={16} />
            Le nombre indique les radios de chaque thème, tous lieux confondus.
          </p>
        </section>
      )}
    </>
  )
}
