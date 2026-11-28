// Rôle : l'écran Passeport (maquette 10, F6, ELS-20), à l'adresse
// /passeport. Les moments du membre rangés par pays, du pays le plus
// récemment visité au plus ancien, avec leur nombre de moments. Privé :
// sans compte, rien n'est montré ni demandé à l'API (MembersOnly).
import { Link } from 'react-router'
import { getPassport } from '../api/passport-api.js'
import { EmptyMoments } from '../components/EmptyMoments.jsx'
import { Icon } from '../components/Icon.jsx'
import { LoadError } from '../components/LoadError.jsx'
import { MembersOnly, SignInRequired } from '../components/MembersOnly.jsx'
import { useApiData } from '../hooks/use-api-data.js'
import { formatMomentCount } from '../time/moment-time.js'

const TITLE = 'Passeport'

// « 27 novembre 2026 » : le jour du dernier moment, à l'heure de
// l'appareil (comme la date du consentement dans AccountPage).
const DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

// Ne reçoit rien. Renvoie l'écran du passeport, ou le message « connectez-
// vous » sans compte.
export function PassportPage() {
  return (
    <MembersOnly title={TITLE}>
      <PassportContent />
    </MembersOnly>
  )
}

// Le passeport d'un membre connecté. Composant à part : useApiData appelle
// l'API dès son affichage, ce qui ne doit arriver qu'avec une session.
function PassportContent() {
  const { status, data: countries, error, retry } = useApiData(getPassport)

  // Session expirée entre-temps : l'API répond 401, on affiche le même
  // message que sans compte.
  if (status === 'error' && error.status === 401) return <SignInRequired title={TITLE} />

  return (
    <>
      <header className="screen-header">
        <h1>{TITLE}</h1>
        <p className="lead">Vos moments, rangés par pays.</p>
      </header>
      <p className="note">
        <Icon name="lock" size={16} />
        Privé : vous seul le voyez.
      </p>
      {status === 'loading' && <p role="status">Chargement…</p>}
      {status === 'error' && <LoadError error={error} onRetry={retry} />}
      {status === 'success' && <CountryList countries={countries} />}
    </>
  )
}

// Reçoit les pays renvoyés par l'API ; renvoie leurs cartes et le lien
// vers tous les moments, ou l'explication d'un passeport vide.
function CountryList({ countries }) {
  if (countries.length === 0) return <EmptyMoments title="Votre passeport est encore vide." />

  return (
    <>
      <ul className="card-list passport-list" aria-label="Pays de mon passeport">
        {countries.map((country) => (
          <li key={country.countryCode}>
            <Link to={`/passeport/${country.countryCode}`} className="place-card">
              <span className="place-card__badge">
                <Icon name="book" size={24} />
              </span>
              <span className="place-card__text">
                <span className="place-card__name">{country.countryName}</span>
                <span className="place-card__meta">
                  {formatMomentCount(country.momentCount)} · dernier le{' '}
                  {DATE_FORMAT.format(new Date(country.lastKeptAt))}
                </span>
              </span>
              <Icon name="chevron" />
            </Link>
          </li>
        ))}
      </ul>
      <Link className="button-secondary button-link" to="/moments">
        Tous mes moments
      </Link>
    </>
  )
}
