// Rôle : les deux messages de problème du lecteur, écrits à un seul
// endroit (ELS-25, maquette 07), et montrés par la vue Écoute (ELS-97), dans
// la colonne de l'ordinateur comme dans le tiroir du téléphone (ELS-110) :
// - flux en panne : la cause en mots simples, « Réessayer » et la radio
//   suivante de la liste d'entrée ;
// - son bloqué par le navigateur : un bouton pour relancer le son.
// Chacun est une alerte (role="alert") : elle est annoncée dès qu'elle
// apparaît, sans déplacer le focus.
import { Icon } from './Icon.jsx'

// La cause d'une panne, en mots simples (maquette 07).
const FAILURE_TEXT = {
  timeout: 'Aucun son n’est arrivé au bout de 10 secondes : la radio est peut-être hors ligne pour l’instant.',
  network: 'La connexion à cette radio a été coupée. Vérifiez votre connexion, ou essayez une autre radio.',
  decode: 'Le son de cette radio est arrivé abîmé : votre navigateur n’a pas pu le lire.',
  unsupported: 'Cette radio n’émet pas en ce moment, ou votre navigateur ne sait pas lire son flux.',
}

// Flux en panne (maquette 07). Reçoit l'état du lecteur (usePlayer) ;
// renvoie l'alerte, avec « Réessayer » et, s'il y a une autre radio dans
// la liste d'entrée, « Radio suivante de Dakar ».
export function StreamFailure({ player }) {
  return (
    <div role="alert" className="player-problem">
      <p className="player-problem__title">
        <Icon name="alert" size={20} />
        Cette radio ne répond pas
      </p>
      <p>{FAILURE_TEXT[player.failure] ?? FAILURE_TEXT.unsupported}</p>
      <div className="player-problem__actions">
        <button type="button" className="button-secondary" onClick={player.resume}>
          Réessayer
        </button>
        {player.nextInEntry && (
          <button type="button" className="button-primary" onClick={player.next}>
            Radio suivante{player.entry ? ` ${nextHint(player.entry)}` : ''}
          </button>
        )}
      </div>
    </div>
  )
}

// « de Dakar » ou « du thème Highlife » : d'où vient la radio suivante.
// Reçoit la liste d'entrée ; renvoie le texte.
function nextHint(entry) {
  return entry.kind === 'theme' ? `du thème ${entry.name}` : `de ${entry.name}`
}

// Son bloqué par le navigateur (lecture automatique interdite). Reçoit
// l'état du lecteur ; renvoie l'alerte et le bouton « Relancer le son ».
export function SoundBlocked({ player }) {
  return (
    <div role="alert" className="player-problem">
      <p className="player-problem__title">
        <Icon name="info" size={20} />
        Votre navigateur a bloqué le son
      </p>
      <p>La radio marche : touchez « Relancer le son » pour l’écouter.</p>
      <div className="player-problem__actions">
        <button type="button" className="button-primary" onClick={player.resume}>
          Relancer le son
        </button>
      </div>
    </div>
  )
}
