// Rôle : écran des lieux, l'accueil d'Elsewhere (maquette 01, F1). Liste
// les lieux qui ont des radios en direct, avec leur pays, leur heure locale
// et leur nombre de radios. Sans compte. Toucher un lieu ouvre son tableau
// du direct (/lieux/:id).
//
// Avec la capitale de chaque pays (ELS-70, ADR-0019), la liste compte
// environ 200 lieux, triés par pays en français par l'API : on y cherche
// d'abord son pays. La recherche d'un lieu de la maquette n'est pas codée
// (hors périmètre jusqu'au 14 décembre). Rien n'est trié ni filtré ici :
// la page affiche la liste telle quelle, sans calcul lourd.
//
// Sur ordinateur (64rem de large et plus, ELS-80, ADR-0017), la page prend
// une autre forme, dans PlacesDesktop.jsx : la carte du monde avec un point
// par case qui a des lieux, et des menus « Lieu » et « Radio » à la place
// de la liste. Sur téléphone, rien ne change.
import { Link } from 'react-router'
import { getPlaces } from '../api/places-api.js'
import { Icon } from '../components/Icon.jsx'
import { LoadError } from '../components/LoadError.jsx'
import { PixelFlag, WaveLogo, WorldMap } from '../components/PixelArt.jsx'
import { useApiData } from '../hooks/use-api-data.js'
import { useDesktop } from '../hooks/use-desktop.js'
import { placeSummary } from '../time/place-summary.js'
import { useCurrentMinute } from '../time/use-current-minute.js'
import { PlacesDesktop } from './PlacesDesktop.jsx'

// Ne reçoit rien. Sur ordinateur, renvoie la page de PlacesDesktop.jsx,
// avec la même liste des lieux. Sinon, renvoie l'en-tête (logo en onde et
// carte du monde en pixels, décoratifs, ELS-78), puis la liste des lieux,
// ou l'état du chargement ou de l'erreur.
export function PlacesPage() {
  const { status, data: places, error, retry } = useApiData(getPlaces)
  // La largeur est suivie : agrandir la fenêtre passe d'une forme à l'autre.
  const isDesktop = useDesktop()

  if (isDesktop) return <PlacesDesktop status={status} places={places} error={error} retry={retry} />

  return (
    <div className="places-layout">
      <header className="screen-header">
        {/* Le logo est une image sans texte (alt="") : le titre reste
            « Elsewhere » pour un lecteur d'écran. */}
        <h1 className="brand-title">
          <WaveLogo />
          Elsewhere
        </h1>
        <WorldMap className="world-map--hero" />
        <p className="lead">Écoutez ce qui passe ailleurs, maintenant. Sans compte.</p>
      </header>
      <section className="section" aria-labelledby="places-title">
        <h2 id="places-title">Lieux en direct</h2>
        {status === 'loading' && <p role="status">Chargement…</p>}
        {status === 'error' && <LoadError error={error} onRetry={retry} />}
        {status === 'success' && <PlaceList places={places} />}
      </section>
    </div>
  )
}

// Reçoit la liste des lieux reçue de l'API ; renvoie leurs cartes, ou un
// message honnête s'il n'y en a aucun. L'heure locale de chaque lieu est
// recalculée à chaque nouvelle minute.
function PlaceList({ places }) {
  const now = useCurrentMinute()

  if (places.length === 0) {
    return <p className="note">Aucun lieu n'a de radio en direct pour l'instant.</p>
  }

  return (
    <>
      <ul className="card-list" aria-labelledby="places-title">
        {places.map((place) => (
          <li key={place.id}>
            <Link to={`/lieux/${place.id}`} className="place-card">
              {/* Le drapeau en pixels du pays (ELS-78), décoratif : le nom
                  du lieu et du pays suit. */}
              <span className="place-card__badge">
                <PixelFlag countryCode={place.countryCode} size={30} />
              </span>
              <span className="place-card__text">
                <span className="place-card__name">
                  {place.name}, {place.countryName}
                </span>
                <span className="place-card__meta">
                  {placeSummary(place, now)}
                </span>
              </span>
              <Icon name="chevron" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="note">
        <Icon name="info" />
        Heure locale de chaque lieu. Lieux choisis par les curateurs.
      </p>
    </>
  )
}
