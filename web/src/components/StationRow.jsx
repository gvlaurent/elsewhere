// Rôle : une ligne de station (composant « Ligne station » des maquettes 02
// et 04) : son nom, son lieu quand la liste mélange plusieurs lieux, et son
// titre en cours, ou « Titre indisponible » écrit en toutes lettres.
// Le titre reçu a déjà passé la règle des 5 minutes côté API : ce composant
// ne l'invente ni ne le complète jamais.
import { Icon } from './Icon.jsx'

// Reçoit station = { id, name, title, placeName?, countryName? } ; title
// vaut null quand il est indisponible. placeName est donné par l'écran d'un
// thème (stations de plusieurs lieux) ; countryName n'est pas affiché ici.
// Renvoie la ligne, à placer dans un élément de liste (<li>).
export function StationRow({ station }) {
  const label = station.placeName ? `${station.name} · ${station.placeName}` : station.name

  return (
    <div className="station-row">
      <span className={station.title ? 'station-mark' : 'station-mark station-mark--muted'}>
        <Icon name="radio" size={22} />
      </span>
      <div className="station-text">
        <p className="station-name">{label}</p>
        {station.title ? (
          <p className="station-title">
            <Icon name="music" size={16} />
            <span>{station.title}</span>
          </p>
        ) : (
          // L'absence de titre ne passe pas que par le gris : elle est
          // écrite, avec une icône (RGAA 3.1).
          <p className="station-title station-title--missing">
            <Icon name="info" size={16} />
            <span>Titre indisponible</span>
          </p>
        )}
      </div>
    </div>
  )
}
