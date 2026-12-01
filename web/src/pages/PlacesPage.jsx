// Rôle : écran des lieux, l'accueil d'Elsewhere (maquette 01, F1). Liste
// les lieux qui ont des radios en direct, avec leur pays, leur heure locale
// et leur nombre de radios. Sans compte. Toucher un lieu ouvre son tableau
// du direct (/lieux/:id).
//
// Avec la capitale de chaque pays (ELS-70, ADR-0019), 196 lieux sont
// importés, et environ 140 ont au moins une radio : ce sont eux que liste
// l'API, triés par pays en français. On y cherche d'abord son pays. Pour ne pas faire défiler toute la liste, un champ
// « Chercher un lieu » la filtre à chaque lettre, sur le nom du lieu et
// celui du pays en français (ELS-92, maquette 01, story A1 d'Aminata). Le
// filtre se fait dans le navigateur, sur la liste déjà reçue : aucune
// nouvelle demande à l'API (comparaison dans places/match-place.js). Rien
// n'est trié ici : la page garde l'ordre de l'API.
//
// Sur ordinateur (64rem de large et plus), depuis la refonte Atlas
// (ELS-97), la carte (PlacesDesktop.jsx) est dans la coquille
// (AtlasShell.jsx) et reste visible sous toutes les vues : l'adresse
// /lieux n'ouvre plus que la vue Écoute de la colonne passeport
// (ListenView.jsx). La recherche de cet écran ne vise que le téléphone.
//
// Sur téléphone, depuis le tiroir (ELS-110), cet écran est la page de
// derrière le tiroir du passeport (PhoneShell.jsx), et celle qu'il montre
// quand on ouvre directement une vue plein écran. Il n'y a plus de barre
// d'onglets : « Écouter par thème » mène aux thèmes, en attendant les
// thèmes flottants d'ELS-112.
import { useRef, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { Icon } from '../components/Icon.jsx'
import { LoadError } from '../components/LoadError.jsx'
import { LoadingStatus } from '../components/LoadingStatus.jsx'
import { PixelFlag, WaveLogo, WorldMap } from '../components/PixelArt.jsx'
import { useDesktop } from '../hooks/use-desktop.js'
import { filterPlaces } from '../places/match-place.js'
import { placeSummary } from '../time/place-summary.js'
import { useCurrentMinute } from '../time/use-current-minute.js'
import { ListenView } from '../components/ListenView.jsx'

// Ne reçoit rien. Sur ordinateur, renvoie la vue Écoute de la colonne
// passeport (la carte est déjà dans la coquille, qui lit elle-même la
// liste des lieux). Sur téléphone, renvoie l'écran des lieux, avec la
// liste lue par la coquille du téléphone (PhoneShell.jsx), qui la passe
// par le contexte de l'emplacement de l'écran (useOutletContext) : une
// seule lecture pour la page et le tiroir. La largeur est suivie :
// agrandir la fenêtre passe d'une forme à l'autre.
export function PlacesPage() {
  const placesResult = useOutletContext()
  const isDesktop = useDesktop()
  // Contournement : quand la fenêtre passe sous 64rem, cet écran peut être
  // redessiné une dernière fois dans la colonne de l'ordinateur, juste
  // avant que Layout ne la remplace par la coquille du téléphone. Là, il
  // n'y a pas de liste partagée (placesResult vaut undefined) : on garde
  // la vue Écoute pour ce dernier affichage.
  if (isDesktop || !placesResult) return <ListenView />
  return <PhonePlacesPage placesResult={placesResult} />
}

// L'écran des lieux du téléphone. Ne reçoit rien ; renvoie l'en-tête (logo
// en onde et carte du monde en pixels, décoratifs, ELS-78) avec le lien
// vers les thèmes, puis la liste des lieux, ou l'état du chargement ou de
// l'erreur. Reçoit placesResult : la lecture de la liste des lieux
// ({ status, data, error, retry }, useApiData), faite par la coquille.
// Exporté pour la coquille du téléphone (PhoneShell.jsx).
export function PhonePlacesPage({ placesResult }) {
  const { status, data: places, error, retry } = placesResult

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
        {/* L'accès aux thèmes, qui avaient un onglet avant le tiroir. */}
        <Link className="places-layout__themes" to="/themes">
          <Icon name="music" size={18} />
          Écouter par thème
        </Link>
      </header>
      <section className="section" aria-labelledby="places-title">
        <h2 id="places-title">Lieux en direct</h2>
        {/* Après 3 s d'attente, le texte annonce le réveil du serveur
            (ELS-119) ; une vraie erreur garde LoadError (ELS-69). */}
        {status === 'loading' && <LoadingStatus />}
        {status === 'error' && <LoadError error={error} onRetry={retry} />}
        {status === 'success' && <PlaceList places={places} />}
      </section>
    </div>
  )
}

// Reçoit la liste des lieux reçue de l'API ; renvoie le champ de
// recherche puis les cartes des lieux qui correspondent, ou un message
// honnête s'il n'y a aucun lieu (et alors pas de champ). L'heure locale de
// chaque lieu est recalculée à chaque nouvelle minute.
function PlaceList({ places }) {
  const now = useCurrentMinute()
  const [query, setQuery] = useState('')
  // Le champ, pour lui rendre le focus quand on le vide par un bouton :
  // le bouton disparaît, le clavier reste ainsi au bon endroit.
  const searchRef = useRef(null)

  if (places.length === 0) {
    return <p className="note">Aucun lieu n'a de radio en direct pour l'instant.</p>
  }

  const shown = filterPlaces(places, query)

  // Vide le champ en un geste (croix du champ, ou bouton « Voir tous les
  // lieux » quand rien ne correspond), puis remet le focus dans le champ.
  function clearSearch() {
    setQuery('')
    searchRef.current.focus()
  }

  return (
    <>
      {/* role="search" signale un repère de recherche aux lecteurs d'écran. */}
      <div className="place-search" role="search">
        <label className="field-label" htmlFor="place-search">
          Chercher un lieu
        </label>
        <div className="place-search__box">
          <input
            ref={searchRef}
            id="place-search"
            className="field-input place-search__input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Ville ou pays, par exemple Dakar"
            autoComplete="off"
            // Pas de correction automatique sur un nom de ville étranger.
            autoCorrect="off"
            spellCheck={false}
          />
          {query !== '' && (
            <button type="button" className="place-search__clear" onClick={clearSearch} aria-label="Effacer la recherche">
              <Icon name="close" />
            </button>
          )}
        </div>
        {/* Zone annoncée (RGAA 7.5) : le lecteur d'écran lit le nombre de
            résultats quand il change, sans interrompre l'auditeur
            (polite ; role="status" dit la même chose aux lecteurs plus
            anciens). Elle existe dès l'affichage, vide tant que le champ
            l'est : une zone ajoutée en même temps que son texte n'est pas
            toujours lue. */}
        <p className="visually-hidden" role="status" aria-live="polite">
          {query.trim() === '' ? '' : resultCount(shown.length)}
        </p>
      </div>
      {shown.length === 0 ? (
        <div className="place-search__empty">
          <p className="note">
            <Icon name="info" />
            Aucun lieu ne correspond à « {query.trim()} ».
          </p>
          <button type="button" className="button-secondary" onClick={clearSearch}>
            Voir tous les lieux
          </button>
        </div>
      ) : (
        <ul className="card-list" aria-labelledby="places-title">
          {shown.map((place) => (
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
      )}
      <p className="note">
        <Icon name="info" />
        Heure locale de chaque lieu. Lieux choisis par les curateurs.
      </p>
    </>
  )
}

// Pourquoi : le compteur annoncé s'accorde au nombre. Reçoit le nombre de
// lieux trouvés ; renvoie la phrase lue par le lecteur d'écran.
function resultCount(count) {
  if (count === 0) return 'Aucun lieu trouvé'
  if (count === 1) return '1 lieu trouvé'
  return `${count} lieux trouvés`
}
