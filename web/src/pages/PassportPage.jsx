// Rôle : l'écran Passeport (maquette 10, F6, ELS-20), à l'adresse
// /passeport. Les moments du membre rangés par pays, du pays le plus
// récemment visité au plus ancien, avec leur nombre de moments. Privé :
// sans compte, rien n'est montré ni demandé à l'API (MembersOnly).
//
// Sur ordinateur, depuis la refonte Atlas (ELS-103), /passeport ouvre la
// vue Passeport de la colonne (PassportView.jsx : tampons de la semaine,
// tous les pays, compteurs). Le téléphone garde cet écran jusqu'au tiroir
// (ELS-113).
import { Link } from 'react-router'
import { getPassport } from '../api/passport-api.js'
import { EmptyMoments } from '../components/EmptyMoments.jsx'
import { Icon } from '../components/Icon.jsx'
import { LoadError } from '../components/LoadError.jsx'
import { PixelFlag } from '../components/PixelArt.jsx'
import { MembersOnly } from '../components/MembersOnly.jsx'
import { PassportView } from '../components/PassportView.jsx'
import { useDesktop } from '../hooks/use-desktop.js'
import { useMemberData } from '../hooks/use-member-data.js'
import { formatMomentLocalDate } from '../time/moment-time.js'
import { formatMomentCount } from './passport-text.js'

const TITLE = 'Passeport'

// Ne reçoit rien. Sur ordinateur, renvoie la vue Passeport de la colonne ;
// sur téléphone, l'écran du passeport, ou le message « connectez-vous »
// sans compte. La largeur est suivie : agrandir la fenêtre passe d'une
// forme à l'autre.
export function PassportPage() {
  return useDesktop() ? <PassportView /> : <PhonePassportPage />
}

// L'écran du passeport du téléphone. Ne reçoit rien ; renvoie l'écran, ou
// le message « connectez-vous » sans compte.
function PhonePassportPage() {
  return (
    <MembersOnly title={TITLE}>
      <PassportContent />
    </MembersOnly>
  )
}

// Le passeport d'un membre connecté. Composant à part : useMemberData
// appelle l'API dès son affichage, ce qui ne doit arriver qu'avec une
// session. Une session expirée (401) est confiée à MembersOnly.
function PassportContent() {
  const { status, data: countries, error, retry } = useMemberData(getPassport)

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
                {/* Le drapeau du pays (ELS-78), décoratif : son nom suit. */}
                <PixelFlag countryCode={country.countryCode} size={30} />
              </span>
              <span className="place-card__text">
                <span className="place-card__name">{country.countryName}</span>
                {/* Le jour vécu sur place lors du dernier moment, comme
                    l'heure des moments, et non le jour de l'appareil. */}
                <span className="place-card__meta">
                  {formatMomentCount(country.momentCount)} · dernier le{' '}
                  {formatMomentLocalDate(country.lastLocalTime)}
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
