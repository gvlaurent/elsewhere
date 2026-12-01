// Rôle : le formulaire d'inscription (ELS-21, story F4) avec son
// consentement (ELS-18, story C2), partagé par les deux tailles d'écran :
// l'écran du téléphone (RegisterPage.jsx) et l'onglet « Créer mon
// passeport » de la vue Connexion sur ordinateur (SignInView.jsx,
// ELS-106). Il envoie POST /api/auth/register par l'état de connexion
// (useAuth). Comme LoginForm.jsx, il ne décide pas où aller après le
// succès : l'écran qui l'entoure s'en charge.
//
// Le consentement : la case n'est jamais pré-cochée, et l'inscription est
// bloquée tant que le membre ne l'a pas cochée lui-même. L'API le vérifie
// aussi (consent: true exigé) et enregistre la date, prise sur le serveur.
//
// Deux présentations du même accord, un seul texte (CONSENT_TEXT) :
// - téléphone : le texte complet est l'étiquette de la case ;
// - colonne passeport (ELS-106) : l'étiquette courte de la maquette,
//   « J’accepte qu’Elsewhere conserve mes moments. », et un bouton « Ce
//   qu’on garde » qui déplie le texte complet juste dessous (Échap le
//   replie, ELS-107). Le texte complet reste à un clic, et il est toujours
//   relié à la case par aria-describedby, même replié : un lecteur
//   d'écran entend ce que l'on accepte sans avoir à déplier.
//
// Les choix « atlas ? … : … » (ici et dans LoginForm.jsx) sont
// provisoires : le tiroir du téléphone (ELS-113) prendra le rendu Atlas,
// et ils disparaîtront alors.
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

// Le message quand la case n'est pas cochée : vouvoiement des écrans
// actuels, tutoiement de la refonte Atlas.
const CONSENT_REQUIRED = 'Cochez la case pour accepter : sans elle, le compte ne peut pas être créé.'
const CONSENT_REQUIRED_ATLAS = 'Coche la case pour accepter : sans elle, ton passeport ne peut pas être créé.'

// Reçoit :
// - atlas : true dans la colonne passeport (étiquette courte et « Ce qu’on
//   garde », « Créer mon passeport », tutoiement) ;
// - children : ce qui suit le bouton (le lien vers la connexion du téléphone).
// Renvoie le formulaire.
export function RegisterForm({ atlas = false, children }) {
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
      const message = atlas ? CONSENT_REQUIRED_ATLAS : CONSENT_REQUIRED
      showErrors({ fieldErrors: { consent: message }, formError: FIELD_ERROR_SUMMARY }, fieldRefs())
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

  const submitLabel = atlas ? 'Créer mon passeport' : 'Créer mon compte'
  const sendingLabel = atlas ? 'Création du passeport…' : 'Création du compte…'

  // noValidate : voir LoginForm.jsx.
  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      {/* Dans la colonne, les phrases de l'interface tutoient (ELS-106). */}
      <FormAlert message={atlas ? familiarFormError(formError) : formError} />
      <TextField
        id="email"
        label="E-mail"
        type="email"
        autoComplete="email"
        placeholder={atlas ? 'nom@exemple.fr' : 'vous@exemple.fr'}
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
        atlas={atlas}
        checked={consent}
        onChange={(checked) => {
          setConsent(checked)
          clearFieldError('consent')
        }}
        error={fieldErrors.consent}
        inputRef={consentRef}
      />

      <button type="submit" className="button-primary" aria-disabled={isSending}>
        {isSending ? sendingLabel : submitLabel}
      </button>
      {children}
    </form>
  )
}

// La case de consentement et son message d'erreur. Reçoit atlas (la
// présentation de la colonne), checked, onChange(checked), error et
// inputRef. Renvoie le bloc de la case.
function ConsentField({ atlas, checked, onChange, error, inputRef }) {
  // Le texte complet, déplié ou non (colonne passeport seulement).
  const [isOpen, setIsOpen] = useState(false)
  const errorId = error ? 'consent-error' : undefined
  // Accessibilité : aria-describedby lit aussi un élément masqué (hidden) :
  // la case est reliée au texte complet même quand il est replié.
  const describedBy = [atlas ? 'consent-details' : undefined, errorId].filter(Boolean).join(' ') || undefined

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
        <label htmlFor="consent">{atlas ? CONSENT_SHORT : CONSENT_TEXT}</label>
      </div>
      {atlas && (
        <>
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
        </>
      )}
      {error && (
        <p id={errorId} className="field-error">
          {error}
        </p>
      )}
    </div>
  )
}
