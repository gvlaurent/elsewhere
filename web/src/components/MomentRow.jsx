// Rôle : une ligne de moment (maquette 11, F6), partagée par l'écran d'un
// pays du passeport et par « Mes moments » : la station, le lieu, l'heure
// sur place au moment gardé, le titre ou « Titre non transmis par la
// radio », le thème d'entrée s'il existe, et la suppression avec
// confirmation.
import { useEffect, useRef, useState } from 'react'
import { deleteMoment } from '../api/moments-api.js'
import { useSessionExpired } from '../hooks/use-session-expired.js'
import { MISSING_TITLE } from '../player/player-context.js'
import { formatMomentLocalTime } from '../time/moment-time.js'
import { FormAlert } from './FormAlert.jsx'
import { Icon } from './Icon.jsx'
import { PixelFlag } from './PixelArt.jsx'

// Reçoit moment (tel que l'API le renvoie : stationName, placeName,
// countryName, localTime, trackTitle, themeName…) et onDeleted(id), appelé
// quand le moment n'existe plus en base. Renvoie un élément de liste <li>.
export function MomentRow({ moment, onDeleted }) {
  const { id, stationName, placeName, countryCode, countryName, localTime, trackTitle, themeName } = moment
  // idle : rien en cours ; confirming : la question est posée ; deleting :
  // la demande est partie.
  const [step, setStep] = useState('idle')
  const [error, setError] = useState('')
  const deleteButtonRef = useRef(null)
  const cancelButtonRef = useRef(null)
  // Le focus ne bouge qu'après un geste de la personne, jamais au premier
  // affichage de la liste.
  const hasActedRef = useRef(false)
  const onSessionExpired = useSessionExpired()
  const time = formatMomentLocalTime(localTime)

  // Accessibilité : la question remplace le bouton « Supprimer », qui
  // disparaît ; le focus va donc sur « Annuler » (le choix sans risque),
  // puis revient sur « Supprimer » si la personne renonce.
  useEffect(() => {
    if (!hasActedRef.current) return
    if (step === 'confirming') cancelButtonRef.current?.focus()
    if (step === 'idle') deleteButtonRef.current?.focus()
  }, [step])

  function ask() {
    hasActedRef.current = true
    setError('')
    setStep('confirming')
  }

  async function confirm() {
    if (step === 'deleting') return // second clic ignoré
    setStep('deleting')
    try {
      await deleteMoment(id)
      onDeleted(id)
    } catch (deleteError) {
      // 404 : le moment n'existe déjà plus (supprimé depuis un autre
      // onglet). Le but est atteint, on le retire de la liste.
      if (deleteError.status === 404) {
        onDeleted(id)
        return
      }
      // 401 : la session a expiré. Le moment est toujours là, mais l'écran
      // ne doit plus rien montrer de privé : la garde MembersOnly affiche
      // le message de connexion, comme à l'ouverture.
      if (deleteError.status === 401) {
        onSessionExpired()
        return
      }
      // Sinon il existe toujours : on le dit, au lieu de le cacher.
      setError(deleteError.message)
      setStep('idle')
    }
  }

  return (
    <li className="moment-row">
      <span className="moment-row__badge">
        <PixelFlag countryCode={countryCode} size={30} />
      </span>
      <div className="moment-row__text">
        <p className="moment-row__station">{stationName}</p>
        <p className="moment-row__meta">{[placeName, countryName].filter(Boolean).join(', ')}</p>
        {/* <time> : l'heure lisible par une machine, sans fuseau, comme
            l'API la donne. */}
        {time && (
          <p className="moment-row__meta">
            <time dateTime={localTime}>{time}, heure locale</time>
          </p>
        )}
        {/* Jamais de faux titre : sans titre gardé, on l'écrit en toutes
            lettres, avec une icône, pas seulement en gris (RGAA 3.1). */}
        {trackTitle ? (
          <p className="moment-row__title">
            <Icon name="music" size={16} />
            {trackTitle}
          </p>
        ) : (
          <p className="moment-row__title moment-row__title--missing">
            <Icon name="info" size={16} />
            {MISSING_TITLE}
          </p>
        )}
        {themeName && <p className="moment-row__meta">Thème d’entrée : {themeName}</p>}

        <FormAlert message={error} />
        {step === 'idle' ? (
          <button
            ref={deleteButtonRef}
            type="button"
            className="moment-row__delete"
            onClick={ask}
            // Le nom de la station distingue les boutons d'une liste pour
            // un lecteur d'écran ; il commence par le texte visible.
            aria-label={`Supprimer le moment ${stationName}`}
          >
            Supprimer
          </button>
        ) : (
          <div className="moment-row__confirm">
            <p>Supprimer ce moment ? Il ne pourra pas être retrouvé.</p>
            <div className="moment-row__actions">
              <button
                type="button"
                className="button-danger"
                onClick={confirm}
                aria-disabled={step === 'deleting'}
              >
                Oui, supprimer
              </button>
              <button
                ref={cancelButtonRef}
                type="button"
                className="button-secondary"
                onClick={() => setStep('idle')}
                disabled={step === 'deleting'}
              >
                Annuler
              </button>
            </div>
          </div>
        )}
      </div>
    </li>
  )
}
