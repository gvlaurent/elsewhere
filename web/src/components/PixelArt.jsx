// Rôle : les illustrations en pixel art de l'interface (ELS-78, ADR-0015),
// en petits composants réutilisables par tous les écrans, mobile comme
// ordinateur (ELS-79). Les SVG sont fabriqués par
// web/scripts/build-pixel-art.js et versionnés dans src/assets/pixel/ ;
// l'antenne sur son île est recadrée depuis l'image du prototype de
// Gabriel (prototype/assets/ecran_1.webp), sans son texte. Les drapeaux,
// eux, sont des fichiers à part, servis à la demande (ELS-85, ADR-0020) :
// voir PixelFlag.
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
import { FLAG_CODES } from './flag-codes.js'

// Les codes pays qui ont un drapeau (ELS-85, ADR-0020) : environ 250
// fichiers de web/public/flags/, produits par
// web/scripts/build-pixel-flags.js (six dessinés à la main, les autres
// tirés de flag-icons). Un Set : la question « ce code a-t-il un
// drapeau ? » se pose sans parcourir la liste.
const FLAG_CODE_SET = new Set(FLAG_CODES)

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

// Le drapeau en pixels du pays d'un lieu, d'une radio, d'un moment ou
// d'une page du passeport. Reçoit le code pays ISO 3166-1 (deux lettres,
// par exemple « NG ») et la largeur affichée en pixels (la hauteur suit,
// en 3:2). Pour un code sans drapeau, ou sans code, renvoie la petite
// antenne : jamais un faux drapeau. Décoratif (alt="") : le nom du pays
// est toujours écrit à côté.
//
// Les drapeaux ne sont pas dans le paquet JavaScript de l'interface : ce
// sont des fichiers statiques (web/public/flags/<code>.svg), que le
// navigateur ne demande que pour les drapeaux affichés.
export function PixelFlag({ countryCode, size }) {
  const code = countryCode?.toLowerCase()
  // Sécurité : seul un code de la liste produite par le script devient une
  // adresse. Un code inconnu ou mal formé (« ../x ») ne fabrique jamais
  // une adresse, donc jamais une image cassée ni une requête inattendue.
  if (!FLAG_CODE_SET.has(code)) return <PixelAntenna size={size} />
  // data-country-code dit quel drapeau est affiché (tests, outils du
  // navigateur), sans rien annoncer au lecteur d'écran. BASE_URL : la
  // racine du site donnée par Vite (« / »).
  return (
    <img
      src={`${import.meta.env.BASE_URL}flags/${code}.svg`}
      alt=""
      className="pixel-flag"
      data-country-code={code.toUpperCase()}
      width={size}
      height={Math.round((size * 2) / 3)}
      // loading="lazy" : un drapeau loin de l'écran (bas de la liste des
      // 200 lieux) n'est chargé que quand on s'en approche.
      loading="lazy"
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
