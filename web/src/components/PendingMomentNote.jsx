// Rôle : sur les écrans d'inscription et de connexion (maquette 08,
// ELS-26), rappelle le moment en attente : il sera gardé sans ressaisie
// dès que le compte sera créé ou la connexion faite. Dans la vue Connexion
// de la colonne passeport (ELS-106), le même rappel, tutoyé, avec le mot
// de la refonte : le moment est « tamponné ».
import { useState } from 'react'
import { describeMoment, readPendingMoment } from '../player/pending-moment.js'
import { Icon } from './Icon.jsx'

// Reçoit le texte de la fin de phrase (« dès votre compte créé ») et atlas
// (true dans la colonne passeport : « Ton moment t’attend… »). Renvoie la
// note, ou rien s'il n'y a pas de moment en attente.
export function PendingMomentNote({ when, atlas = false }) {
  // Lu une seule fois, à l'ouverture de l'écran.
  const [pending] = useState(readPendingMoment)
  if (!pending) return null
  const text = atlas
    ? `Ton moment t’attend : ${describeMoment(pending)}. Il sera tamponné ${when}, sans rien ressaisir.`
    : `Votre moment vous attend : ${describeMoment(pending)}. Il sera gardé ${when}, sans rien ressaisir.`
  return (
    <p className="note pending-moment">
      <Icon name="music" size={16} />
      {text}
    </p>
  )
}
