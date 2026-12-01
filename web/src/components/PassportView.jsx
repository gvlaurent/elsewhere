// Rôle : la vue Passeport de la colonne, sur ordinateur (ELS-103, refonte
// Atlas), à l'adresse /passeport. Rendu de la maquette
// docs/design/atlas/ecran-principal.html, sur le fond encre de la colonne :
//
//   Cette semaine, 3 villes        Tout le passeport   ← titre et lien
//   ┌──────┐  ╭──────╮  ┌ ─ ─ ─┐
//   │DAKAR │  │LAGOS │  │ LIMA │                       ← tampons, 3 colonnes
//   │30 nov│  ╰──────╯  └ ─ ─ ─┘
//   Tout le passeport                                  ← tous les pays
//   Sénégal · 2 moments · dernier le 30 novembre 2026
//   ───────────────────────────────────────────
//   3 pays traversés                3 moments gardés   ← pied
//
// D'où viennent les données (aucune nouvelle route ni table) :
// - les tampons : GET /api/moments, réduits aux 7 derniers jours et à une
//   ville chacun par weekStamps (passport/week-stamps.js) ;
// - « Tout le passeport » et « N pays traversés » : GET /api/passport (le
//   passeport par pays d'ELS-20) ;
// - « N moments gardés » : le nombre de moments de GET /api/moments ;
// - la ville sur la carte : GET /api/places, déjà public. Un moment ne
//   porte pas l'identifiant de son lieu, seulement son nom et son pays : on
//   le retrouve dans cette liste.
//
// Un clic sur un tampon choisit la ville sur la carte : il navigue vers
// /lieux avec state.placeId, le même renvoi que /lieux/:id
// (desktop-redirects.jsx), lu par la carte (PlacesDesktop). Il ne lance
// pas le son.
//
// Sans compte, rien de privé n'est demandé à l'API. L'application ne garde
// pas d'historique des écoutes sans compte : le seul tampon possible est le
// moment en attente (ELS-26, sessionStorage), avec l'heure sur place notée
// au toucher si on la connaît, puis l'invitation « Crée ton passeport pour
// les garder », vers la vue Connexion (/inscription), qui ramène ici après
// le succès (ELS-106). Le visiteur n'a ni
// « Tout le passeport » ni compteurs : il n'a pas de passeport.
//
// Sur téléphone, /passeport garde son écran actuel (PassportPage.jsx) ;
// ELS-113 posera les vues dans le tiroir.
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { getMoments } from '../api/moments-api.js'
import { getPassport } from '../api/passport-api.js'
import { getPlaces } from '../api/places-api.js'
import { useAuth } from '../auth/auth-context.js'
import { useApiData } from '../hooks/use-api-data.js'
import { useMemberData } from '../hooks/use-member-data.js'
import { formatCountryCount, formatKeptCount, formatMomentCount, formatWeekTitle } from '../pages/passport-text.js'
import { cityKey, weekStamps } from '../passport/week-stamps.js'
import { readPendingMoment } from '../player/pending-moment.js'
import { formatMomentLocalDate, formatMomentShortTime } from '../time/moment-time.js'
import { Icon } from './Icon.jsx'
import { LoadError } from './LoadError.jsx'
import { MembersOnly } from './MembersOnly.jsx'
import { PixelFlag } from './PixelArt.jsx'
import { Stamp } from './Stamp.jsx'

const TITLE = 'Passeport'
const NO_PLACES = []
// L'ancre de « Tout le passeport » : la liste des pays, plus bas dans la vue.
const ALL_COUNTRIES_ID = 'tout-le-passeport'
const SELECT_ACTION = 'choisir sur la carte'
// La note d'un tampon dont la ville n'est plus sur la carte.
const OFF_MAP = 'Plus sur la carte'
const PENDING = 'En attente'

// Ne reçoit rien. Renvoie la vue : celle du visiteur sans compte, ou celle
// du membre, gardée par MembersOnly (attente de la session, serveur
// injoignable, session expirée).
export function PassportView() {
  const { user, isLoading, loadError } = useAuth()
  // La liste publique des lieux, pour retrouver la ville d'un tampon sur la
  // carte. Si elle manque, les tampons restent visibles, sans clic.
  const places = useApiData(getPlaces)
  const placeList = places.status === 'success' ? places.data : NO_PLACES
  // Liste lue : une ville qui n'y est pas est vraiment hors de la carte.
  // Pendant la lecture (ou en cas d'erreur), on ne l'affirme pas.
  const placesReady = places.status === 'success'
  const navigate = useNavigate()

  // Choisit un lieu sur la carte. Reçoit son identifiant. La carte lit
  // state.placeId à chaque navigation (PlacesDesktop) ; /lieux ouvre la
  // vue Écoute. Aucun play() : choisir n'est pas écouter.
  function selectPlace(placeId) {
    navigate('/lieux', { state: { placeId } })
  }

  const isVisitor = !isLoading && !loadError && !user
  return (
    <div className="passport-view">
      {/* La vue a son rendu Atlas (hasAtlasPage) : la colonne ne pose plus
          son « Retour à l'écoute », la vue le pose elle-même, sur l'encre. */}
      <Link className="passport-view__back" to="/lieux">
        <Icon name="back" />
        Retour à l’écoute
      </Link>
      {isVisitor ? (
        <VisitorPassport places={placeList} placesReady={placesReady} onSelect={selectPlace} />
      ) : (
        <MembersOnly title={TITLE}>
          <MemberPassport places={placeList} placesReady={placesReady} onSelect={selectPlace} />
        </MembersOnly>
      )}
    </div>
  )
}

// Retrouve un lieu de la carte à partir du pays et du nom d'une ville.
// Reçoit la liste des lieux, le code du pays et le nom. Renvoie le lieu,
// ou null s'il n'est pas sur la carte.
// Limites connues, assumées (un moment ne garde pas l'identifiant de son
// lieu, seulement des copies de son nom et de son pays) :
// - deux lieux du même nom dans un même pays : le premier de la liste
//   gagne (aucun cas aujourd'hui : un lieu par capitale, ADR-0019) ;
// - ville renommée depuis le moment, ou sans radio en direct (l'API ne
//   liste que les lieux qui en ont) : null. Le tampon reste visible, sans
//   bouton, avec la note « Plus sur la carte ».
function findPlace(places, countryCode, placeName) {
  return places.find((place) => place.countryCode === countryCode && place.name === placeName) ?? null
}

// Le passeport d'un membre connecté. Reçoit la liste des lieux,
// placesReady (la liste est-elle lue ?) et onSelect(placeId). Renvoie le titre, puis le chargement, l'erreur, ou les
// tampons, tous les pays et les compteurs.
function MemberPassport({ places, placesReady, onSelect }) {
  const moments = useMemberData(getMoments)
  const passport = useMemberData(getPassport)
  // « Maintenant », lu une fois à l'ouverture de la vue : la semaine ne
  // glisse pas pendant qu'on la regarde.
  const [now] = useState(() => Date.now())
  const failed = [moments, passport].find((result) => result.status === 'error')

  // Réessaie seulement ce qui a échoué. Ne reçoit rien.
  function retry() {
    if (moments.status === 'error') moments.retry()
    if (passport.status === 'error') passport.retry()
  }

  let content = <p role="status">Chargement…</p>
  if (failed) content = <LoadError error={failed.error} onRetry={retry} />
  else if (moments.status === 'success' && passport.status === 'success') {
    const stamps = weekStamps(moments.data, now)
    content = (
      <>
        <WeekStamps count={stamps.length} withAllLink>
          {stamps.length === 0 ? (
            <p className="passport-view__empty">
              Aucun tampon ces 7 derniers jours. Choisis une ville sur la carte pour l’écouter.
            </p>
          ) : (
            <ul className="passport-view__stamps">
              {stamps.map((stamp) => {
                const place = findPlace(places, stamp.countryCode, stamp.placeName)
                return (
                  <li key={stamp.key}>
                    <Stamp
                      stampKey={stamp.key}
                      name={stamp.placeName}
                      detail={formatMomentShortTime(stamp.localTime) ?? ''}
                      dateTime={stamp.localTime}
                      countryCode={stamp.countryCode}
                      note={placesReady && !place ? OFF_MAP : undefined}
                      onSelect={place ? () => onSelect(place.id) : undefined}
                      actionLabel={SELECT_ACTION}
                    />
                  </li>
                )
              })}
            </ul>
          )}
        </WeekStamps>
        <AllCountries countries={passport.data} />
        <div className="passport-view__counts">
          <p>{formatCountryCount(passport.data.length)}</p>
          <p>{formatKeptCount(moments.data.length)}</p>
        </div>
      </>
    )
  }

  return (
    <>
      {/* Lu par le lecteur d'écran, pas dessiné : le titre de la colonne dit
          déjà « Passeport ». Un seul <h1>, comme dans les autres vues. */}
      <h1 className="visually-hidden">{TITLE}</h1>
      {content}
    </>
  )
}

// Le bloc des tampons. Reçoit count (le nombre de villes), withAllLink
// (montrer le lien « Tout le passeport ») et children (les tampons ou le
// message). Renvoie une région nommée par son titre.
function WeekStamps({ count, withAllLink, children }) {
  return (
    <section className="passport-view__week" aria-labelledby="passport-week-title">
      <div className="passport-view__week-head">
        <h2 id="passport-week-title" className="passport-view__heading">
          {formatWeekTitle(count)}
        </h2>
        {/* Une ancre dans la même vue : la liste des pays est plus bas. */}
        {withAllLink && <a href={`#${ALL_COUNTRIES_ID}`}>Tout le passeport</a>}
      </div>
      {children}
    </section>
  )
}

// « Tout le passeport » : tous les pays du membre (l'ancien écran
// Passeport), du plus récent au plus ancien, chacun vers son détail
// (/passeport/:countryCode). Reçoit les pays de l'API ; renvoie la région.
function AllCountries({ countries }) {
  return (
    <section className="passport-view__all" aria-labelledby={ALL_COUNTRIES_ID}>
      {/* tabIndex -1 : l'ancre peut y amener le focus, sans ajouter une
          étape à la touche Tab. */}
      <h2 id={ALL_COUNTRIES_ID} tabIndex={-1} className="passport-view__heading">
        Tout le passeport
      </h2>
      {countries.length === 0 ? (
        <p className="passport-view__empty">Ton passeport est encore vide.</p>
      ) : (
        <ul className="passport-view__countries" aria-label="Pays de mon passeport">
          {countries.map((country) => (
            <li key={country.countryCode}>
              <Link to={`/passeport/${country.countryCode}`} className="passport-view__country">
                <PixelFlag countryCode={country.countryCode} size={24} />
                <span>
                  <span className="passport-view__country-name">{country.countryName}</span>
                  {/* Le jour vécu sur place lors du dernier moment. */}
                  <span className="passport-view__country-meta">
                    {formatMomentCount(country.momentCount)} · dernier le{' '}
                    {formatMomentLocalDate(country.lastLocalTime)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="passport-view__more">
        <Link to="/moments">Tous mes moments</Link>
      </p>
    </section>
  )
}

// Le passeport d'un visiteur sans compte. Reçoit la liste des lieux,
// placesReady et onSelect(placeId). Renvoie le moment en attente en tampon
// s'il existe, puis l'invitation à créer son passeport. Aucun appel privé
// à l'API.
function VisitorPassport({ places, placesReady, onSelect }) {
  // Lu une seule fois, à l'ouverture de la vue (sessionStorage).
  const [pending] = useState(readPendingMoment)
  // Le lieu sur la carte, seulement pour le clic. Le dessin, lui, n'attend
  // pas la liste des lieux (voir pendingStampKey).
  const place = pending?.placeId ? (places.find((candidate) => candidate.id === pending.placeId) ?? null) : null
  const time = pending ? formatMomentShortTime(pending.localTime) : null

  return (
    <>
      <h1 className="visually-hidden">{TITLE}</h1>
      <WeekStamps count={pending ? 1 : 0} withAllLink={false}>
        {pending ? (
          <ul className="passport-view__stamps">
            <li>
              <Stamp
                stampKey={pendingStampKey(pending)}
                name={pending.placeName ?? pending.stationName ?? 'Moment en attente'}
                // La date et l'heure sur place au toucher, si on les connaît.
                detail={time ?? undefined}
                dateTime={time ? pending.localTime : undefined}
                countryCode={pending.countryCode ?? undefined}
                note={placesReady && pending.placeId && !place ? `${PENDING} · ${OFF_MAP}` : PENDING}
                onSelect={place ? () => onSelect(place.id) : undefined}
                actionLabel={SELECT_ACTION}
              />
            </li>
          </ul>
        ) : (
          <p className="passport-view__empty">Aucun tampon pour l’instant.</p>
        )}
      </WeekStamps>
      <p className="passport-view__create">
        {/* state.from (ELS-106) : après l'inscription, la vue Connexion
            ramène ici, au Passeport, et non à l'Écoute par défaut. */}
        <Link to="/inscription" state={{ from: '/passeport' }}>
          Crée ton passeport pour les garder
        </Link>
      </p>
    </>
  )
}

// La clé de dessin du tampon d'un moment en attente, tirée du moment
// lui-même : stable dès le premier affichage, sans attendre la liste des
// lieux. Avec le pays et la ville, la même clé que le tampon de cette
// ville une fois le compte créé (« SN:Dakar ») ; sinon la ville seule ;
// sinon la station (moment pris d'une page de thème, sans lieu). Jamais
// « undefined ». Reçoit le moment en attente ; renvoie la clé.
function pendingStampKey(pending) {
  if (pending.countryCode && pending.placeName) return cityKey(pending.countryCode, pending.placeName)
  if (pending.placeName) return `lieu:${pending.placeName}`
  return `station:${pending.stationId}`
}
