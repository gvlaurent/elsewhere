// Rôle : dans la vue Connexion du passeport (SignInView.jsx, ELS-106 ;
// colonne de l'ordinateur ou tiroir du téléphone, ELS-110), rappelle le
// moment en attente (ELS-26) : il sera tamponné sans ressaisie dès que le
// passeport sera créé ou la connexion faite. Tutoyé, avec le mot de la
// refonte : le moment est « tamponné ».
import { useState } from 'react'
import { describeMoment, readPendingMoment } from '../player/pending-moment.js'
import { Icon } from './Icon.jsx'

// Reçoit le texte de la fin de phrase (« dès ta connexion »). Renvoie la
// note, ou rien s'il n'y a pas de moment en attente.
export function PendingMomentNote({ when }) {
  // Lu une seule fois, à l'ouverture de l'écran.
  const [pending] = useState(readPendingMoment)
  if (!pending) return null
  return (
    <p className="note pending-moment">
      <Icon name="music" size={16} />
      Ton moment t’attend : {describeMoment(pending)}. Il sera tamponné {when}, sans rien ressaisir.
    </p>
  )
}
