// Rôle : les illustrations en pixel art de l'interface (ELS-78, ADR-0015),
// en petits composants réutilisables par tous les écrans, mobile comme
// ordinateur (ELS-79). Les SVG sont fabriqués par
// web/scripts/build-pixel-art.js et versionnés dans src/assets/pixel/ ;
// l'antenne sur son île est recadrée depuis l'image du prototype de
// Gabriel (prototype/assets/ecran_1.webp), sans son texte.
//
// Toutes ces images sont décoratives : elles ne portent aucune
// information, donc alt="" (le lecteur d'écran les ignore). La carte du
// monde elle-même ne dit pas où sont les radios : sur ordinateur, ce sont
// les antennes posées dessus, de vrais boutons nommés (PlacesMap.jsx,
// ELS-80), qui le disent.
//
// Vite transforme chaque import d'image en adresse : un fichier servi par
// Elsewhere, ou une adresse « data: » pour un tout petit fichier. Les deux
// sont permis par la politique de contenu (img-src 'self' data:).
import antennaIslandUrl from '../assets/pixel/antenna-island.webp'
import antennaUrl from '../assets/pixel/antenna.svg'
import diceUrl from '../assets/pixel/dice.svg'
import mapAntennaUrl from '../assets/pixel/map-antenna.svg'
import waveLogoUrl from '../assets/pixel/wave-logo.svg'
import worldMapUrl from '../assets/pixel/world-map.svg'
import flagCoUrl from '../assets/pixel/flags/co.svg'
import flagGhUrl from '../assets/pixel/flags/gh.svg'
import flagNgUrl from '../assets/pixel/flags/ng.svg'
import flagPtUrl from '../assets/pixel/flags/pt.svg'
import flagSnUrl from '../assets/pixel/flags/sn.svg'
import flagTrUrl from '../assets/pixel/flags/tr.svg'

// Les drapeaux dessinés, par code pays ISO 3166-1 (deux lettres) : les six
// pays des lieux de départ (api/src/config/starting-places.js). Un
// nouveau pays s'ajoute dans web/scripts/build-pixel-art.js, puis ici.
const FLAG_URLS = {
  CO: flagCoUrl,
  GH: flagGhUrl,
  NG: flagNgUrl,
  PT: flagPtUrl,
  SN: flagSnUrl,
  TR: flagTrUrl,
}

// La carte du monde en pixels. Reçoit une classe CSS en plus (taille et
// place selon l'écran) ; renvoie l'image. width et height donnent la
// proportion : le navigateur réserve la place avant le chargement, et la
// page ne saute pas.
export function WorldMap({ className = '' }) {
  return <img src={worldMapUrl} alt="" className={`world-map ${className}`.trim()} width="120" height="46" />
}

// L'antenne sur son île, l'illustration de l'écran d'entrée. Ne reçoit
// rien ; renvoie l'image.
export function AntennaIsland() {
  return <img src={antennaIslandUrl} alt="" className="antenna-island" width="524" height="602" />
}

// La petite antenne et ses ondes, vignette neutre d'une station : nos
// données n'ont pas d'image des lieux, et on n'en invente pas. Reçoit la
// taille affichée en pixels ; renvoie l'image.
export function PixelAntenna({ size }) {
  return <img src={antennaUrl} alt="" className="pixel-antenna" width={size} height={size} />
}

// Le drapeau en pixels du pays d'une radio, d'un moment ou d'une page du
// passeport. Reçoit le code pays ISO 3166-1 (deux lettres, par exemple
// « NG ») et la largeur affichée en pixels (la hauteur suit, en 3:2).
// Pour un pays sans drapeau dessiné, ou sans code, renvoie la petite
// antenne : jamais un faux drapeau. Décoratif (alt="") : le nom du pays
// est toujours écrit à côté.
export function PixelFlag({ countryCode, size }) {
  const code = countryCode?.toUpperCase()
  const url = FLAG_URLS[code]
  if (!url) return <PixelAntenna size={size} />
  // data-country-code dit quel drapeau est affiché (tests, outils du
  // navigateur), sans rien annoncer au lecteur d'écran.
  return (
    <img
      src={url}
      alt=""
      className="pixel-flag"
      data-country-code={code}
      width={size}
      height={Math.round((size * 2) / 3)}
    />
  )
}

// Le logo en forme d'onde, à côté du nom Elsewhere. Ne reçoit rien ;
// renvoie l'image.
export function WaveLogo() {
  return <img src={waveLogoUrl} alt="" className="wave-logo" width="25" height="11" />
}

// Le mât en pixels de l'antenne posée sur le point d'un lieu, sur
// ordinateur (ELS-80, ADR-0017 ; classe map-dot__mast depuis ELS-70, car
// l'antenne fait partie du point). Ne reçoit rien ; renvoie l'image
// (10 × 14 pixels, affichée au double). Décorative : le bouton du point
// qui l'entoure porte le nom du lieu.
export function MapAntennaMast() {
  return <img src={mapAntennaUrl} alt="" className="map-dot__mast" width="20" height="28" />
}

// Le dé en pixels du bouton « Surprends-moi » (ELS-80), comme sur le
// prototype. Ne reçoit rien ; renvoie l'image (12 × 12 pixels, affichée au
// double). Décorative : le texte du bouton suit.
export function PixelDice() {
  return <img src={diceUrl} alt="" className="pixel-dice" width="24" height="24" />
}
