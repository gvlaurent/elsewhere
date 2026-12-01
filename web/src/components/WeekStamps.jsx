// Rôle : les tampons de la semaine du passeport (refonte Atlas), écrits une
// seule fois et montrés à deux endroits de la colonne, sur ordinateur :
// - la vue Passeport (PassportView.jsx, ELS-103), en haut ;
// - sous la carte claire de la vue Écoute (ListenView.jsx, ELS-116).
// Ils ont été sortis de PassportView.jsx par ELS-116 : même règle de
// semaine (weekStamps), même dessin (Stamp), même clic, même visiteur.
//
//   Cette semaine, 3 villes        Tout le passeport   ← titre et lien
//   ┌──────┐  ╭──────╮  ┌ ─ ─ ─┐
//   │DAKAR │  │LAGOS │  │ LIMA │                       ← tampons, 3 colonnes
//   │30 nov│  ╰──────╯  └ ─ ─ ─┘
//
// Un clic sur un tampon choisit la ville sur la carte : il navigue vers
// /lieux avec state.placeId, le même renvoi que /lieux/:id
// (desktop-redirects.jsx), lu par la carte (PlacesDesktop) à chaque
// navigation. Il ne lance pas le son et ne coupe pas celui en cours :
// choisir n'est pas écouter.
//
// La ville d'un tampon se retrouve dans la liste publique des lieux
// (GET /api/places) par son pays et son nom : un moment ne garde pas
// l'identifiant de son lieu. Si elle n'y est pas, le tampon reste visible,
// sans bouton, avec la note « Plus sur la carte » : aucune erreur.
//
// Sans compte, l'application ne garde pas d'historique des écoutes : le
// seul tampon possible est le moment en attente (ELS-26, sessionStorage),
// puis l'invitation « Crée ton passeport pour les garder », vers la vue
// Connexion (/inscription), qui ramène à la vue de départ après le succès
// (state.from, ELS-106) : la vue Passeport ou la vue Écoute.
//
// Les deux crochets qui les alimentent (la liste des lieux et le choix sur
// la carte, le moment en attente) sont dans passport/use-week-stamps.js.
import { useId } from 'react'
import { Link, useLocation } from 'react-router'
import { formatWeekTitle } from '../pages/passport-text.js'
import { cityKey } from '../passport/week-stamps.js'
import { formatMomentShortTime } from '../time/moment-time.js'
import { Stamp } from './Stamp.jsx'

const SELECT_ACTION = 'choisir sur la carte'
// La note d'un tampon dont la ville n'est plus sur la carte.
const OFF_MAP = 'Plus sur la carte'
const PENDING = 'En attente'

// Retrouve un lieu de la carte à partir du pays et du nom d'une ville.
// Reçoit la liste des lieux, le code du pays et le nom. Renvoie le lieu,
// ou null s'il n'est pas sur la carte.
// Limites connues, assumées (un moment ne garde pas l'identifiant de son
// lieu, seulement des copies de son nom et de son pays) :
// - deux lieux du même nom dans un même pays : le premier de la liste
//   gagne (aucun cas aujourd'hui : un lieu par capitale, ADR-0019) ;
// - ville renommée depuis le moment, ou sans radio en direct (l'API ne
//   liste que les lieux qui en ont) : null.
function findPlace(places, countryCode, placeName) {
  return places.find((place) => place.countryCode === countryCode && place.name === placeName) ?? null
}

// Le bloc des tampons. Reçoit count (le nombre de villes), allLink (le
// lien « Tout le passeport », ou rien) et children (les tampons ou le
// message). Renvoie une région nommée par son titre.
function WeekSection({ count, allLink, children }) {
  // useId : un identifiant propre à chaque bloc, pour relier la région à
  // son titre sans risque de doublon dans la page.
  const titleId = useId()
  return (
    <section className="week-stamps" aria-labelledby={titleId}>
      <div className="week-stamps__head">
        <h2 id={titleId} className="week-stamps__title">
          {formatWeekTitle(count)}
        </h2>
        {allLink}
      </div>
      {children}
    </section>
  )
}

// Les tampons de la semaine d'un membre. Reçoit stamps (ceux de
// weekStamps, éventuellement complétés par withJustKept), allLink (le lien
// « Tout le passeport ») et ce que renvoie useStampPlaces (places,
// placesReady, selectPlace). Renvoie le bloc, ou le message d'une semaine
// vide.
export function MemberWeekStamps({ stamps, allLink, places, placesReady, selectPlace }) {
  return (
    <WeekSection count={stamps.length} allLink={allLink}>
      {stamps.length === 0 ? (
        <p className="week-stamps__empty">
          Aucun tampon ces 7 derniers jours. Choisis une ville sur la carte pour l’écouter.
        </p>
      ) : (
        <ul className="week-stamps__list">
          {stamps.map((stamp) => {
            const place = findPlace(places, stamp.countryCode, stamp.placeName)
            return (
              <li key={stamp.key}>
                <Stamp
                  styleKey={stamp.key}
                  name={stamp.placeName}
                  detail={formatMomentShortTime(stamp.localTime) ?? ''}
                  dateTime={stamp.localTime ?? undefined}
                  countryCode={stamp.countryCode}
                  note={placesReady && !place ? OFF_MAP : undefined}
                  onSelect={place ? () => selectPlace(place.id) : undefined}
                  actionLabel={SELECT_ACTION}
                />
              </li>
            )
          })}
        </ul>
      )}
    </WeekSection>
  )
}

// Les tampons d'un visiteur sans compte. Reçoit pending (le moment en
// attente, ou null), withEmptyWeek (montrer le bloc vide « Aucun tampon
// pour l'instant » sans moment en attente : oui dans la vue Passeport, non
// sous la vue Écoute, où seule l'invitation reste) et ce que renvoie
// useStampPlaces. Renvoie le tampon du moment en attente s'il existe, puis
// l'invitation à créer son passeport. Aucun appel privé à l'API.
export function VisitorWeekStamps({ pending, withEmptyWeek, places, placesReady, selectPlace }) {
  // Le lieu sur la carte, seulement pour le clic. Le dessin, lui, n'attend
  // pas la liste des lieux (voir pendingStampKey).
  const place = pending?.placeId ? (places.find((candidate) => candidate.id === pending.placeId) ?? null) : null
  const time = pending ? formatMomentShortTime(pending.localTime) : null
  // La vue de départ, pour y revenir après l'inscription (ELS-106, comme
  // KeepMomentPanel). Dans l'état de navigation, pas dans l'adresse ;
  // passport/return-to.js la vérifie quand même.
  const { pathname, search } = useLocation()

  return (
    <>
      {pending ? (
        <WeekSection count={1}>
          <ul className="week-stamps__list">
            <li>
              <Stamp
                styleKey={pendingStampKey(pending)}
                name={pending.placeName ?? pending.stationName ?? 'Moment en attente'}
                // La date et l'heure sur place au toucher, si on les connaît.
                detail={time ?? undefined}
                dateTime={time ? pending.localTime : undefined}
                countryCode={pending.countryCode ?? undefined}
                note={placesReady && pending.placeId && !place ? `${PENDING} · ${OFF_MAP}` : PENDING}
                onSelect={place ? () => selectPlace(place.id) : undefined}
                actionLabel={SELECT_ACTION}
              />
            </li>
          </ul>
        </WeekSection>
      ) : (
        withEmptyWeek && (
          <WeekSection count={0}>
            <p className="week-stamps__empty">Aucun tampon pour l’instant.</p>
          </WeekSection>
        )
      )}
      <p className="week-stamps__create">
        <Link to="/inscription" state={{ from: pathname + search }}>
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
