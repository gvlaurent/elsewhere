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
// - les tampons : GET /api/moments, lu une seule fois pour la carte et la
//   colonne (MemberMomentsProvider, ELS-116), réduits aux 7 derniers jours et à une
//   ville chacun par weekStamps (passport/week-stamps.js) ;
// - « Tout le passeport » et « N pays traversés » : GET /api/passport (le
//   passeport par pays d'ELS-20) ;
// - « N moments gardés » : le nombre de moments de GET /api/moments ;
// - la ville sur la carte : GET /api/places, déjà public. Un moment ne
//   porte pas l'identifiant de son lieu, seulement son nom et son pays : on
//   le retrouve dans cette liste.
//
// Les tampons (titre, grille, clic qui choisit la ville sur la carte sans
// lancer le son, visiteur) sont écrits une fois dans WeekStamps.jsx et
// partagés avec la vue Écoute (ELS-116).
//
// Sans compte, rien de privé n'est demandé à l'API : le moment en attente
// s'il existe, puis l'invitation « Crée ton passeport pour les garder »
// (VisitorWeekStamps) ; après l'inscription, la vue Connexion ramène ici
// (state.from, ELS-106). Le visiteur n'a ni « Tout le passeport » ni
// compteurs : il n'a pas de passeport.
//
// Sur téléphone, /passeport garde son écran actuel (PassportPage.jsx) ;
// ELS-113 posera les vues dans le tiroir.
import { useState } from 'react'
import { Link } from 'react-router'
import { getPassport } from '../api/passport-api.js'
import { useAuth } from '../auth/auth-context.js'
import { useMemberData } from '../hooks/use-member-data.js'
import { formatCountryCount, formatKeptCount, formatMomentCount } from '../pages/passport-text.js'
import { useMemberMomentsData } from '../passport/use-member-moments.js'
import { usePendingMoment, useStampPlaces } from '../passport/use-week-stamps.js'
import { weekStamps } from '../passport/week-stamps.js'
import { formatMomentLocalDate } from '../time/moment-time.js'
import { Icon } from './Icon.jsx'
import { LoadError } from './LoadError.jsx'
import { MembersOnly } from './MembersOnly.jsx'
import { PixelFlag } from './PixelArt.jsx'
import { MemberWeekStamps, VisitorWeekStamps } from './WeekStamps.jsx'

const TITLE = 'Passeport'
// L'ancre de « Tout le passeport » : la liste des pays, plus bas dans la vue.
const ALL_COUNTRIES_ID = 'tout-le-passeport'

// Ne reçoit rien. Renvoie la vue : celle du visiteur sans compte, ou celle
// du membre, gardée par MembersOnly (attente de la session, serveur
// injoignable, session expirée).
export function PassportView() {
  const { user, isLoading, loadError } = useAuth()
  // La liste publique des lieux et le choix d'une ville sur la carte, pour
  // le clic sur un tampon (WeekStamps.jsx, passport/use-week-stamps.js).
  const stampPlaces = useStampPlaces()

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
        <VisitorPassport stampPlaces={stampPlaces} />
      ) : (
        <MembersOnly title={TITLE}>
          <MemberPassport stampPlaces={stampPlaces} />
        </MembersOnly>
      )}
    </div>
  )
}

// Le passeport d'un membre connecté. Reçoit stampPlaces (ce que renvoie
// useStampPlaces). Renvoie le titre, puis le chargement, l'erreur, ou les
// tampons, tous les pays et les compteurs.
function MemberPassport({ stampPlaces }) {
  // Les moments partagés avec la carte et la vue Écoute (une seule lecture
  // de GET /api/moments, ELS-116), relus à l'ouverture de la vue.
  const moments = useMemberMomentsData()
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
        <MemberWeekStamps
          stamps={stamps}
          // Une ancre dans la même vue : la liste des pays est plus bas.
          allLink={<a href={`#${ALL_COUNTRIES_ID}`}>Tout le passeport</a>}
          {...stampPlaces}
        />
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

// Le passeport d'un visiteur sans compte. Reçoit stampPlaces (ce que
// renvoie useStampPlaces). Renvoie le titre caché, le moment en attente en
// tampon s'il existe (sinon une semaine vide), puis l'invitation à créer
// son passeport. Aucun appel privé à l'API.
function VisitorPassport({ stampPlaces }) {
  const pending = usePendingMoment()
  return (
    <>
      <h1 className="visually-hidden">{TITLE}</h1>
      <VisitorWeekStamps pending={pending} withEmptyWeek {...stampPlaces} />
    </>
  )
}
