// Rôle : le tableau du direct d'un lieu (maquette 02, F1), à l'adresse
// /lieux/:id. Montre chaque radio active du lieu avec son titre en cours,
// ou « Titre non transmis par la radio » : l'API ne donne un titre que s'il a été lu il
// y a moins de 5 minutes, et l'écran n'en invente jamais.
//
// Chaque station a son bouton de lecture (ELS-25) : la liste d'entrée est
// ce lieu, et « Radio suivante » restera dans ses stations.
//
// Dès l'ouverture (ELS-90, ADR-0023), le titre des stations qui donnent
// leurs titres est demandé une fois, et s'ajoute à sa ligne dès qu'il
// arrive (useLiveTitles) ; l'ordre des stations ne bouge pas.
// Hors de ce ticket : le guide du lieu (ELS-27).
import { useEffect, useMemo, useRef } from 'react'
import { Link, useParams } from 'react-router'
import { getPlaceBoard } from '../api/places-api.js'
import { BackLink } from '../components/BackLink.jsx'
import { Icon } from '../components/Icon.jsx'
import { LoadError } from '../components/LoadError.jsx'
import { StationRow } from '../components/StationRow.jsx'
import { useApiData } from '../hooks/use-api-data.js'
import { placeEntry } from '../player/entry-list.js'
import { useLiveTitles } from '../hooks/use-live-titles.js'
import { placeSummary } from '../time/place-summary.js'
import { useCurrentMinute } from '../time/use-current-minute.js'

// Ne reçoit rien : l'identifiant du lieu est lu dans l'adresse. Renvoie
// toujours un titre <h1>, puis le tableau, ou l'état du chargement, de
// l'erreur ou du lieu inconnu. Cet écran ne s'affiche que sur téléphone :
// sur ordinateur, /lieux/:id ramène à la page Lieux, lieu choisi
// (PlaceBoardRoute, desktop-redirects.jsx, ELS-86, ADR-0021).
export function PlaceBoardPage() {
  const { id } = useParams()
  const { status, data, error, retry } = useApiData(getPlaceBoard, id)
  const headingRef = useRef(null)

  // Accessibilité : à l'ouverture d'un lieu (ou au passage à un autre), le
  // focus va sur le titre, comme le formulaire de connexion le fait pour ses erreurs : le
  // lecteur d'écran annonce le nouvel écran au lieu de rester sur le lien
  // touché. Le titre est le même élément pendant tout le chargement, donc
  // il garde le focus quand le nom du lieu arrive.
  useEffect(() => {
    headingRef.current?.focus()
  }, [id])

  // 404 : le lieu n'existe pas, ou l'adresse ne contient pas que des
  // chiffres (refusée sans requête par places-api.js).
  const isUnknown = status === 'error' && error.status === 404
  let heading = 'Tableau du direct'
  if (isUnknown) heading = 'Lieu introuvable'
  else if (status === 'success') heading = data.place.name

  return (
    <>
      <BackLink label="Lieux" />
      <div className="split">
        <header className="screen-header split__aside">
          {/* tabIndex -1 : le titre peut recevoir le focus par le code, sans
              devenir une étape de la touche Tab. */}
          <h1 ref={headingRef} tabIndex={-1}>
            {heading}
          </h1>
          {status === 'success' && <PlaceLead place={data.place} stationCount={data.stations.length} />}
          {isUnknown && (
            <p className="lead">
              Ce lieu n'existe pas ou n'est plus proposé. <Link to="/lieux">Voir les lieux en direct</Link>
            </p>
          )}
        </header>
        <div className="split__main">
          {status === 'loading' && <p role="status">Chargement…</p>}
          {status === 'error' && !isUnknown && <LoadError error={error} onRetry={retry} />}
          {status === 'success' && <StationList place={data.place} stations={data.stations} />}
        </div>
      </div>
    </>
  )
}

// Reçoit le lieu et son nombre de radios ; renvoie « Sénégal · 21 h 58 ·
// 7 radios en direct », dont l'heure avance chaque minute.
// Le nombre est celui des stations reçues avec le tableau, et non le
// stationCount de la liste des lieux : c'est la même définition (stations
// actives du lieu), lue dans la même réponse, donc toujours égale au
// nombre de lignes affichées dessous.
function PlaceLead({ place, stationCount }) {
  const now = useCurrentMinute()
  return <p className="lead">{`${place.countryName} · ${placeSummary({ timezone: place.timezone, stationCount }, now)}`}</p>
}

// Reçoit le lieu et ses stations ; renvoie la note sur les titres et la
// liste des stations, ou un message honnête s'il n'y en a aucune.
function StationList({ place, stations }) {
  // La liste d'entrée du lecteur : les stations de ce lieu, dans l'ordre
  // de l'écran. useMemo la garde identique tant que le tableau ne change pas.
  const entry = useMemo(() => placeEntry(place, stations), [place, stations])
  // Les mêmes stations, dans le même ordre, avec les titres lus depuis
  // l'ouverture de l'écran (ELS-90).
  const shownStations = useLiveTitles(stations)
  return (
    <>
      <p className="note">
        <Icon name="clock" />
        Titres relevés il y a moins de 5 minutes. Sinon : « titre non transmis par la radio ».
      </p>
      {stations.length === 0 ? (
        <p className="note">Aucune radio n'est en direct ici pour l'instant.</p>
      ) : (
        <ul className="card-list" aria-label={`Radios en direct à ${place.name}`}>
          {shownStations.map((station) => (
            // Les stations du tableau n'ont pas de pays : c'est celui du
            // lieu, pour toutes. Il donne le drapeau de la ligne (ELS-78).
            <StationRow key={station.id} station={{ ...station, countryCode: place.countryCode }} entry={entry} />
          ))}
        </ul>
      )}
    </>
  )
}
