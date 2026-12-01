// Rôle : page d'un thème (maquettes 04 et 05, F2, ELS-24). Elle montre les
// stations du thème, de tous les lieux, avec leur lieu et leur titre. Pour
// un thème vide, le message honnête de la maquette 05 et un lien vers le
// thème voisin proposé par l'API, jamais une station au hasard.
// Chaque station a son bouton de lecture (ELS-25) : la liste d'entrée est
// ce thème, et « Radio suivante » restera dans ses stations.
// Dès l'ouverture (ELS-90, ADR-0023), le titre des stations qui donnent
// leurs titres est demandé une fois et s'ajoute à sa ligne (useLiveTitles).
import { useMemo } from 'react'
import { Link, useParams } from 'react-router'
import { getThemeStations } from '../api/themes-api.js'
import { useApiData } from '../hooks/use-api-data.js'
import { Icon } from '../components/Icon.jsx'
import { LoadError } from '../components/LoadError.jsx'
import { StationRow } from '../components/StationRow.jsx'
import { themeEntry } from '../player/entry-list.js'
import { useLiveTitles } from '../hooks/use-live-titles.js'
import { describePlaces, formatRadioCount, ofTheme } from './theme-text.js'

// Ne reçoit rien : le slug est lu dans l'adresse (/themes/:slug).
// Renvoie la page du thème, son chargement, son erreur, ou « Thème
// introuvable ».
export function ThemePage() {
  const { slug } = useParams()
  const { status, data, error, retry } = useApiData(getThemeStations, slug)
  // 404 : le thème n'est pas dans la liste ; 400 : l'adresse ne contient
  // pas un slug valable. Dans les deux cas, aucun thème à montrer.
  const isUnknown = status === 'error' && (error.status === 404 || error.status === 400)

  return (
    <>
      {/* Un vrai lien vers la liste, et non « page précédente » : un thème
          ouvert directement (lien partagé) ramène aussi aux thèmes. */}
      <Link className="back-link back-link--anchor" to="/themes">
        <Icon name="back" />
        Thèmes
      </Link>

      {status === 'loading' && <p role="status">Chargement…</p>}
      {isUnknown && <UnknownTheme />}
      {status === 'error' && !isUnknown && <LoadError error={error} onRetry={retry} />}
      {status === 'success' && <ThemeContent {...data} />}
    </>
  )
}

// Le contenu d'un thème chargé. Reçoit { theme, stations, neighbor } tels
// que les renvoie l'API. Renvoie l'en-tête et la liste des stations, ou le
// message du thème vide. Cet écran ne s'affiche que sur téléphone : sur
// ordinateur, /themes/:slug ramène à la page Lieux, thème choisi dans le
// filtre (ThemeRoute, desktop-redirects.jsx, ELS-87, ADR-0021).
function ThemeContent({ theme, stations, neighbor }) {
  // La liste d'entrée du lecteur : les stations de ce thème, dans l'ordre
  // de l'écran, avec le slug du thème (thème d'entrée d'un moment).
  const entry = useMemo(() => themeEntry(theme, stations), [theme, stations])
  // Les mêmes stations, dans le même ordre, avec les titres lus depuis
  // l'ouverture (ELS-90). Appelé avant le retour du thème vide : un crochet
  // React est toujours appelé, dans le même ordre, à chaque affichage.
  const shownStations = useLiveTitles(stations)
  if (stations.length === 0) return <EmptyTheme theme={theme} neighbor={neighbor} />

  return (
    <div className="split">
      <header className="screen-header split__aside">
        <h1>{theme.name}</h1>
        <p className="lead">
          {formatRadioCount(stations.length)}, {describePlaces(stations)}
        </p>
      </header>
      <div className="split__main">
        <p className="note">
          <Icon name="info" size={16} />
          Titres relevés il y a moins de 5 minutes. Sinon : « titre non transmis par la radio ».
        </p>
        {/* StationRow rend lui-même son élément de liste (<li>). */}
        <ul className="card-list" aria-label={`Radios du thème ${theme.name}`}>
          {shownStations.map((station) => (
            <StationRow key={station.id} station={station} entry={entry} />
          ))}
        </ul>
      </div>
    </div>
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
      <div className="empty-card">
        <Icon name="info" size={28} />
        <p className="empty-title">Aucune radio {ofTheme(theme.name)} pour l’instant.</p>
        <p className="empty-text">Nous préférons vous le dire plutôt que de lancer une station au hasard.</p>
      </div>

      {neighbor ? (
        <section className="section" aria-labelledby="neighbor-theme">
          <h2 id="neighbor-theme">Thème voisin</h2>
          {/* Même carte que les lieux (place-card), ici sans lien : le
              bouton en dessous mène au voisin. */}
          <div className="place-card">
            <span className="place-card__badge">
              <Icon name="music" size={22} />
            </span>
            <div className="place-card__text">
              <p className="place-card__name">{neighbor.name}</p>
              <p className="place-card__meta">{formatRadioCount(neighbor.stationCount)}</p>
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

// Le thème demandé n'est pas dans la liste fermée (404 ou 400 de l'API).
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
