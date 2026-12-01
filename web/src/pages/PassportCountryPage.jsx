// Rôle : l'écran d'un pays du passeport (maquette 11, F6, ELS-20), à
// l'adresse /passeport/:countryCode. Les moments du membre dans ce pays,
// du plus récent au plus ancien, chacun supprimable après confirmation.
// Privé : sans compte, rien n'est montré ni demandé à l'API.
import { useEffect, useRef } from 'react'
import { Link, useParams } from 'react-router'
import { getPassportCountry } from '../api/passport-api.js'
import { Icon } from '../components/Icon.jsx'
import { LoadError } from '../components/LoadError.jsx'
import { MembersOnly } from '../components/MembersOnly.jsx'
import { MomentRow } from '../components/MomentRow.jsx'
import { PixelFlag } from '../components/PixelArt.jsx'
import { useMemberData } from '../hooks/use-member-data.js'
import { useRemovableMoments } from '../hooks/use-removable-moments.js'
import { formatMomentCount } from './passport-text.js'

const TITLE = 'Passeport'
const NOT_IN_PASSPORT = 'Pays absent de votre passeport'

// Ne reçoit rien : le code du pays est lu dans l'adresse. Renvoie l'écran
// du pays, ou le message « connectez-vous » sans compte.
export function PassportCountryPage() {
  // Une enveloppe à lui : sur ordinateur, la vue Passeport a son rendu
  // Atlas (fond encre, ELS-103), et le détail d'un pays y pose sa propre
  // page claire (.passport-country, index.css). Sans effet sur téléphone.
  return (
    <div className="passport-country">
      <MembersOnly title={TITLE}>
        <CountryContent />
      </MembersOnly>
    </div>
  )
}

// Le pays d'un membre connecté : le titre, toujours le même élément <h1>
// du chargement aux moments (le lecteur d'écran ne perd pas sa place),
// puis le chargement, l'erreur, ou les moments.
function CountryContent() {
  const { countryCode } = useParams()
  const { status, data, error, retry } = useMemberData(getPassportCountry, countryCode)
  // Les moments supprimés pendant la visite sont retirés de la liste. Les
  // identifiants sont uniques pour tous les pays.
  const { visible, remove } = useRemovableMoments(data?.moments)
  const headingRef = useRef(null)

  // Accessibilité : à l'ouverture d'un pays (ou au passage à un autre), le
  // focus va sur le titre, comme dans le tableau d'un lieu : le lecteur
  // d'écran annonce le nouvel écran. Le titre est le même élément du
  // chargement aux moments, il garde donc le focus.
  useEffect(() => {
    headingRef.current?.focus()
  }, [countryCode])

  // 404 : aucun moment du membre dans ce pays, ou adresse mal formée (pas
  // deux lettres), que passport-api.js refuse en 404 sans requête. Le 400
  // de l'API ne devrait donc jamais arriver ; s'il arrive, même message.
  const isAbsent = status === 'error' && (error.status === 404 || error.status === 400)
  let heading = TITLE
  if (isAbsent) heading = NOT_IN_PASSPORT
  else if (status === 'success') heading = data.country.countryName

  return (
    <>
      {/* Un vrai lien vers le passeport, et non « page précédente » : un
          pays ouvert directement ramène aussi au passeport. */}
      <Link className="back-link back-link--anchor" to="/passeport">
        <Icon name="back" />
        Passeport
      </Link>
      <header className="screen-header">
        {/* tabIndex -1 : le titre peut recevoir le focus par le code, sans
            devenir une étape de la touche Tab. */}
        <h1 ref={headingRef} tabIndex={-1} className="brand-title">
          {/* Le drapeau du pays, une fois le pays chargé (ELS-78). Décoratif
              (alt="") : le titre reste le nom du pays. */}
          {status === 'success' && <PixelFlag countryCode={data.country.countryCode} size={36} />}
          {heading}
        </h1>
        {isAbsent && (
          <p className="lead">
            Vous n’avez gardé aucun moment dans ce pays. <Link to="/passeport">Retour au passeport</Link>
          </p>
        )}
        {status === 'success' && visible.length > 0 && (
          <p className="lead">{formatMomentCount(visible.length)}, du plus récent au plus ancien</p>
        )}
      </header>
      {status === 'loading' && <p role="status">Chargement…</p>}
      {status === 'error' && !isAbsent && <LoadError error={error} onRetry={retry} />}
      {status === 'success' && (
        <CountryMoments
          countryName={data.country.countryName}
          moments={visible}
          onDeleted={remove}
        />
      )}
    </>
  )
}

// Reçoit le nom du pays, ses moments encore présents et onDeleted(id),
// appelé après chaque suppression. Renvoie la liste des moments, ou le
// message d'un pays dont on vient de tout supprimer.
function CountryMoments({ countryName, moments, onDeleted }) {
  if (moments.length === 0) {
    return (
      <>
        <p className="note">
          <Icon name="info" size={16} />
          Plus aucun moment dans ce pays.
        </p>
        <p className="form-link">
          <Link to="/passeport">Retour au passeport</Link>
        </p>
      </>
    )
  }

  return (
    // « Moments, Nigeria » plutôt que « au Nigeria » : la préposition
    // change d'un pays à l'autre (en France, aux Comores).
    <ul className="card-list moment-list" aria-label={`Moments, ${countryName}`}>
      {moments.map((moment) => (
        <MomentRow key={moment.id} moment={moment} onDeleted={onDeleted} />
      ))}
    </ul>
  )
}
