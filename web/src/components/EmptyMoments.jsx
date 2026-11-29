// Rôle : le message d'un historique vide (passeport ou « Mes moments »,
// F6) : il dit honnêtement qu'il n'y a rien, et comment le remplir.
import { Link } from 'react-router'
import { Icon } from './Icon.jsx'

// Reçoit la phrase de tête (« Votre passeport est encore vide. »). Renvoie
// la carte d'explication et le lien vers les lieux.
export function EmptyMoments({ title }) {
  return (
    <>
      <div className="empty-card">
        <Icon name="book" size={28} />
        <p className="empty-title">{title}</p>
        <p className="empty-text">
          Gardez un moment pendant l’écoute : la station, le lieu, l’heure et le titre s’il est connu
          s’ajoutent ici, rangés par pays.
        </p>
      </div>
      <Link className="button-primary button-link" to="/lieux">
        Explorer les lieux
      </Link>
    </>
  )
}
