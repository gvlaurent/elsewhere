// Rôle : un tampon du passeport (ELS-103, refonte Atlas), comme ceux
// qu'on reçoit à une frontière : le nom de la ville en grandes lettres
// (Big Shoulders Display 800), la date et l'heure sur place en petit, et
// le drapeau en pixels du pays (ELS-85). Composant réutilisable : la vue
// Passeport s'en sert pour les tampons de la semaine, et Mes moments
// (ELS-104) s'en servira pour ses tampons ronds.
//
// Le dessin (cercle ou rectangle, trait plein ou pointillé, rose, ciel ou
// ocre, penché de −5° à +5°) n'est jamais tiré au hasard : il est calculé
// à partir de stampKey par stampStyle (passport/stamp-style.js). Une ville
// garde donc le même tampon d'une visite à l'autre.
//
// Couleurs et polices : seulement les jetons d'ELS-96, dans index.css
// (bloc « ELS-103 »). L'angle passe par une variable CSS (--stamp-angle),
// pas par une couleur écrite en dur.
import { stampStyle } from '../passport/stamp-style.js'
import { PixelFlag } from './PixelArt.jsx'

// Reçoit :
// - stampKey : la clé stable du dessin (« SN:Dakar ») ;
// - name : le nom de la ville, écrit tel quel (le CSS le met en
//   majuscules : le lecteur d'écran lit le vrai nom) ;
// - detail : le texte en petit (« 30 nov., 22 h 05 », « En attente ») ;
// - dateTime (option) : l'heure sur place lisible par une machine ; le
//   détail est alors un élément <time> ;
// - countryCode (option) : le pays, pour son drapeau en pixels ;
// - onSelect (option) : appelée au clic. Le tampon devient alors un vrai
//   <button> ; sans elle, ce n'est qu'une image de texte ;
// - actionLabel (option) : ce que fait le clic (« choisir sur la carte »),
//   ajouté au nom du bouton pour le lecteur d'écran.
// Renvoie le tampon.
export function Stamp({ stampKey, name, detail, dateTime, countryCode, onSelect, actionLabel }) {
  const { shape, line, color, angle } = stampStyle(stampKey)
  const className = `stamp stamp--${shape} stamp--${line} stamp--${color}`
  // Une variable CSS, lue par « transform: rotate(var(--stamp-angle)) ».
  const style = { '--stamp-angle': `${angle}deg` }
  const content = (
    <>
      {/* Décoratif (alt="") : le nom de la ville suit. */}
      {countryCode && (
        <span className="stamp__flag">
          <PixelFlag countryCode={countryCode} size={18} />
        </span>
      )}
      <span className="stamp__name">{name}</span>
      <span className="stamp__detail">{dateTime ? <time dateTime={dateTime}>{detail}</time> : detail}</span>
    </>
  )

  if (!onSelect) {
    return (
      <div className={className} style={style}>
        {content}
      </div>
    )
  }
  return (
    <button
      type="button"
      className={`${className} stamp--button`}
      style={style}
      onClick={onSelect}
      // Le nom commence par le texte visible (la ville, la date s'il y en
      // a une), puis dit ce que fait le bouton : on le retrouve à la voix
      // comme à l'œil.
      aria-label={`${[name, detail].filter(Boolean).join(', ')} : ${actionLabel}`}
    >
      {content}
    </button>
  )
}
