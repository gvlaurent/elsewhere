// Rôle : le formulaire d'inscription (ELS-21, story F4) avec son
// consentement (ELS-18, story C2), dans l'onglet « Créer mon passeport »
// de la vue Connexion (SignInView.jsx, ELS-106) : dans la colonne sur
// ordinateur, dans le tiroir sur téléphone (ELS-110). Il envoie POST /api/auth/register par l'état de connexion
// (useAuth). Comme LoginForm.jsx, il ne décide pas où aller après le
// succès : l'écran qui l'entoure s'en charge.
//
// Le consentement : la case n'est jamais pré-cochée, et l'inscription est
// bloquée tant que le membre ne l'a pas cochée lui-même. L'API le vérifie
// aussi (consent: true exigé) et enregistre la date, prise sur le serveur.
//
// L'accord : l'étiquette courte de la maquette (ELS-106), « J’accepte
// qu’Elsewhere conserve mes moments. », et un bouton « Ce qu’on garde »
// qui déplie le texte complet (CONSENT_TEXT) juste dessous (Échap le
// replie, ELS-107). Le texte complet reste à un clic, et il est toujours
// relié à la case par aria-describedby, même replié : un lecteur d'écran
// entend ce que l'on accepte sans avoir à déplier.
//
// Depuis ELS-110, plus aucun écran ne montre l'ancienne version vouvoyée
// du téléphone (texte complet en étiquette) : elle a disparu.
import { useRef, useState } from 'react'
import { useAuth } from '../auth/auth-context.js'
import { FIELD_ERROR_SUMMARY, familiarFormError, splitFormErrors } from '../forms/form-errors.js'
import { useFormErrors } from '../forms/use-form-errors.js'
import { FormAlert } from './FormAlert.jsx'
import { TextField } from './TextField.jsx'

// Champs dans l'ordre d'affichage : le premier en erreur reçoit le focus.
const FIELDS = ['email', 'password', 'consent']

// Texte complet de l'accord : ce qui est gardé, et pourquoi. Il ne promet
// que ce qui existe. L'export et la suppression des données (F7)
// arriveront avec ELS-40 : ce texte sera mis à jour à ce moment-là. Seule
// source du texte, exportée pour les tests.
export const CONSENT_TEXT =
  "J'accepte qu'Elsewhere conserve mon e-mail et la date de cet accord, puis les moments et les listes que je garderai, pour faire fonctionner mon compte et mon passeport."

// L'étiquette courte de la colonne passeport (ticket ELS-106).
const CONSENT_SHORT = 'J’accepte qu’Elsewhere conserve mes moments.'

// Le message quand la case n'est pas cochée.
const CONSENT_REQUIRED = 'Coche la case pour accepter : sans elle, ton passeport ne peut pas être créé.'

// Ne reçoit rien. Renvoie le formulaire.
export function RegisterForm() {
  const { register } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [consent, setConsent] = useState(false) // jamais pré-cochée (C2)
  const [isSending, setIsSending] = useState(false)
  const { fieldErrors, formError, clearErrors, showErrors, clearFieldError } = useFormErrors(FIELDS)
  const emailRef = useRef(null)
  const passwordRef = useRef(null)
  const consentRef = useRef(null)

  // Les champs et leurs références, pour donner le focus au premier fautif.
  const fieldRefs = () => ({ email: emailRef, password: passwordRef, consent: consentRef })

  async function handleSubmit(event) {
    // Le formulaire est envoyé par JavaScript, sans recharger la page.
    event.preventDefault()
    // Un second clic pendant l'envoi est ignoré. Le bouton n'est pas désactivé
    // (disabled) : il perdrait le focus, et l'utilisateur au clavier avec lui.
    if (isSending) return
    clearErrors()
    if (!consent) {
      showErrors({ fieldErrors: { consent: CONSENT_REQUIRED }, formError: FIELD_ERROR_SUMMARY }, fieldRefs())
      return
    }
    setIsSending(true)
    try {
      await register({ email, password, consent })
      // Réussi : user est rempli, l'écran qui entoure le formulaire se
      // redessine et mène plus loin.
    } catch (error) {
      // 409 : l'API ne dit pas quel champ est en cause, mais c'est l'e-mail.
      const errors =
        error.status === 409
          ? { fieldErrors: { email: error.message }, formError: FIELD_ERROR_SUMMARY }
          : splitFormErrors(error, FIELDS)
      showErrors(errors, fieldRefs())
      setIsSending(false)
    }
  }

  // noValidate : voir LoginForm.jsx.
  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      {/* Les phrases de l'interface tutoient (ELS-106). */}
      <FormAlert message={familiarFormError(formError)} />
      <TextField
        id="email"
        label="E-mail"
        type="email"
        autoComplete="email"
        placeholder="nom@exemple.fr"
        value={email}
        onChange={(value) => {
          setEmail(value)
          clearFieldError('email')
        }}
        error={fieldErrors.email}
        inputRef={emailRef}
      />
      <TextField
        id="password"
        label="Mot de passe"
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(value) => {
          setPassword(value)
          clearFieldError('password')
        }}
        hint="12 caractères au moins."
        error={fieldErrors.password}
        inputRef={passwordRef}
      />

      <ConsentField
        checked={consent}
        onChange={(checked) => {
          setConsent(checked)
          clearFieldError('consent')
        }}
        error={fieldErrors.consent}
        inputRef={consentRef}
      />

      <button type="submit" className="button-primary" aria-disabled={isSending}>
        {isSending ? 'Création du passeport…' : 'Créer mon passeport'}
      </button>
    </form>
  )
}

// La case de consentement et son message d'erreur. Reçoit checked,
// onChange(checked), error et inputRef. Renvoie le bloc de la case.
function ConsentField({ checked, onChange, error, inputRef }) {
  // Le texte complet, déplié ou non.
  const [isOpen, setIsOpen] = useState(false)
  const errorId = error ? 'consent-error' : undefined
  // Accessibilité : aria-describedby lit aussi un élément masqué (hidden) :
  // la case est reliée au texte complet même quand il est replié.
  const describedBy = ['consent-details', errorId].filter(Boolean).join(' ')

  return (
    <div className="consent">
      <div className="consent-row">
        <input
          ref={inputRef}
          id="consent"
          name="consent"
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          // Obligatoire : dit au lecteur d'écran, sans la bulle du
          // navigateur (le formulaire est en noValidate, voir plus haut).
          aria-required="true"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
        />
        <label htmlFor="consent">{CONSENT_SHORT}</label>
      </div>
      {/* Un bouton, pas un lien : il ne mène nulle part, il déplie. Hors
          de l'étiquette, pour qu'un clic dessus ne coche pas la case. */}
      <button
        type="button"
        className="consent__toggle"
        aria-expanded={isOpen}
        aria-controls="consent-details"
        onClick={() => setIsOpen((open) => !open)}
        // Échap replie le texte (ELS-107 : ce qui s'ouvre se ferme avec
        // Échap). Replié, la touche est laissée au reste de la page.
        onKeyDown={(event) => {
          if (event.key === 'Escape' && isOpen) setIsOpen(false)
        }}
      >
        Ce qu’on garde
      </button>
      <p id="consent-details" className="consent__details" hidden={!isOpen}>
        {CONSENT_TEXT}
      </p>
      {error && (
        <p id={errorId} className="field-error">
          {error}
        </p>
      )}
    </div>
  )
}
