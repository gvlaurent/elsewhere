// Rôle : écran des thèmes (maquette 03, F2, ELS-24). La liste fermée des
// thèmes, chacun avec son nombre de radios ; un thème vide reste visible,
// sa page dira honnêtement qu'il n'a pas de radio. On affiche le nombre de
// radios du thème, sans prétendre qu'elles le jouent en ce moment.
import { Link } from 'react-router'
import { getThemes } from '../api/themes-api.js'
import { useApiData } from '../api/use-api-data.js'
import { Icon } from '../components/Icon.jsx'
import { LoadError } from '../components/LoadError.jsx'

// Ne reçoit rien ; renvoie l'écran des thèmes.
export function ThemesPage() {
  const themes = useApiData(getThemes)

  return (
    <>
      <header className="screen-header">
        <h1>Thèmes</h1>
        <p className="lead">Une liste fermée, choisie par les curateurs. Les radios de plusieurs lieux s'y mélangent.</p>
      </header>

      {themes.status === 'loading' && <p role="status">Chargement…</p>}
      {themes.status === 'error' && <LoadError error={themes.error} onRetry={themes.retry} />}
      {themes.status === 'success' && (
        <section className="section" aria-labelledby="all-themes">
          <h2 id="all-themes">Tous les thèmes</h2>
          <ul className="chip-list" aria-labelledby="all-themes">
            {themes.data.map((theme) => (
              <li key={theme.slug}>
                {/* Le texte visible (« Highlife · 11 ») est court ; le nom
                    accessible le dit en entier au lecteur d'écran. */}
                <Link className="chip" to={`/themes/${theme.slug}`} aria-label={`${theme.name}, ${radioCount(theme.stationCount)}`}>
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

// Reçoit un nombre de radios ; renvoie « aucune radio », « 1 radio » ou
// « 11 radios ».
function radioCount(count) {
  if (count === 0) return 'aucune radio'
  return count === 1 ? '1 radio' : `${count} radios`
}
