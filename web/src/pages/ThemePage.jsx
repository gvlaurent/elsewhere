// Rôle : page d'un thème (maquettes 04 et 05, F2, ELS-24). Elle montre les
// stations du thème, de tous les lieux, avec leur lieu et leur titre. Pour
// un thème vide, le message honnête de la maquette 05 et un lien vers le
// thème voisin proposé par l'API, jamais une station au hasard.
// La lecture et « radio suivante » viendront avec ELS-25.
import { Link, useParams } from 'react-router'
import { getThemeStations } from '../api/themes-api.js'
import { useApiData } from '../api/use-api-data.js'
import { Icon } from '../components/Icon.jsx'
import { LoadError } from '../components/LoadError.jsx'
import { StationRow } from '../components/StationRow.jsx'

// « à Accra et à Lagos » : la liste française, avec « et » avant le dernier.
const PLACES_FORMAT = new Intl.ListFormat('fr', { style: 'long', type: 'conjunction' })

// Ne reçoit rien : le slug est lu dans l'adresse (/themes/:slug).
// Renvoie la page du thème, son chargement, son erreur, ou « Thème
// introuvable » si l'API répond 404.
export function ThemePage() {
  const { slug } = useParams()
  const page = useApiData(getThemeStations, slug)

  return (
    <>
      <Link className="back-link back-link--anchor" to="/themes">
        <Icon name="back" />
        Thèmes
      </Link>

      {page.status === 'loading' && <p role="status">Chargement…</p>}
      {page.status === 'error' && page.error.status === 404 && <UnknownTheme />}
      {page.status === 'error' && page.error.status !== 404 && <LoadError error={page.error} onRetry={page.retry} />}
      {page.status === 'ready' && <ThemeContent {...page.data} />}
    </>
  )
}

// Le contenu d'un thème chargé. Reçoit { theme, stations, neighbor } tels
// que les renvoie l'API. Renvoie l'en-tête et la liste des stations, ou le
// message du thème vide.
function ThemeContent({ theme, stations, neighbor }) {
  if (stations.length === 0) return <EmptyTheme theme={theme} neighbor={neighbor} />

  // Les lieux, sans doublon, dans l'ordre où l'API range les stations.
  const places = [...new Set(stations.map((station) => station.placeName))]

  return (
    <>
      <header className="screen-header">
        <h1>{theme.name}</h1>
        <p className="lead">
          {radioCount(stations.length)}, {PLACES_FORMAT.format(places.map((place) => `à ${place}`))}
        </p>
      </header>
      <p className="note">
        <Icon name="info" size={16} />
        Titres relevés il y a moins de 5 minutes. Sinon : « titre indisponible ».
      </p>
      <ul className="station-list" aria-label={`Radios du thème ${theme.name}`}>
        {stations.map((station) => (
          <li key={station.id}>
            <StationRow station={station} />
          </li>
        ))}
      </ul>
    </>
  )
}

// Le thème vide (maquette 05). Reçoit le thème et son voisin (null si aucun
// thème voisin n'a de radio : on ne propose alors rien d'autre que la liste).
function EmptyTheme({ theme, neighbor }) {
  return (
    <>
      <header className="screen-header">
        <h1>{theme.name}</h1>
        <p className="lead">Aucune radio pour l’instant</p>
      </header>
      <div className="card empty-card">
        <Icon name="info" size={28} />
        <p className="empty-title">Aucune radio de {theme.name.toLowerCase()} pour l’instant.</p>
        <p className="empty-text">Nous préférons vous le dire plutôt que de lancer une station au hasard.</p>
      </div>

      {neighbor ? (
        <section className="section" aria-labelledby="neighbor-theme">
          <h2 id="neighbor-theme">Thème voisin</h2>
          <div className="card neighbor-card">
            <span className="station-mark">
              <Icon name="music" size={22} />
            </span>
            <div>
              <p className="station-name">{neighbor.name}</p>
              <p className="station-title">{radioCount(neighbor.stationCount)}</p>
            </div>
          </div>
          <Link className="button-primary button-link" to={`/themes/${neighbor.slug}`}>
            Aller au thème {neighbor.name}
          </Link>
        </section>
      ) : (
        <p className="form-link">
          <Link to="/themes">Voir tous les thèmes</Link>
        </p>
      )}
    </>
  )
}

// Le thème demandé n'est pas dans la liste fermée (404 de l'API).
function UnknownTheme() {
  return (
    <header className="screen-header">
      <h1>Thème introuvable</h1>
      <p className="lead">
        Ce thème ne fait pas partie de la liste. <Link to="/themes">Voir tous les thèmes</Link>
      </p>
    </header>
  )
}

// Reçoit un nombre de radios (au moins 1) ; renvoie « 1 radio » ou « 3 radios ».
function radioCount(count) {
  return count === 1 ? '1 radio' : `${count} radios`
}
