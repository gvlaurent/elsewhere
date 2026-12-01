// Rôle : le formulaire de connexion (ELS-21, story F4), partagé par les
// deux tailles d'écran : l'écran du téléphone (LoginPage.jsx) et la vue
// Connexion de la colonne passeport sur ordinateur (SignInView.jsx,
// ELS-106). La logique est écrite une seule fois ; seul l'habillage change,
// par la feuille de style de chaque conteneur. Les choix « atlas ? … : … »
// sont provisoires : ils disparaîtront avec le tiroir du téléphone
// (ELS-113), qui prendra le rendu Atlas.
//
// Il envoie POST /api/auth/login par l'état de connexion (useAuth). Les
// refus de l'API (401 identifiants faux, 429 trop d'essais) s'affichent en
// tête du formulaire ; une erreur de champ (400) s'affiche sous le champ,
// qui reçoit le focus. Le formulaire ne décide pas où aller après le
// succès : quand useAuth a rempli le membre, l'écran qui l'entoure se
// redessine et mène plus loin.
import { useRef, useState } from 'react'
import { useAuth } from '../auth/auth-context.js'
import { familiarFormError, splitFormErrors } from '../forms/form-errors.js'
import { useFormErrors } from '../forms/use-form-errors.js'
import { FormAlert } from './FormAlert.jsx'
import { TextField } from './TextField.jsx'

const FIELDS = ['email', 'password']

// Reçoit :
// - atlas : true dans la colonne passeport (tutoiement de la refonte) ;
// - children : ce qui suit le bouton (le lien vers l'inscription du téléphone).
// Renvoie le formulaire.
export function LoginForm({ atlas = false, children }) {
  const { logIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSending, setIsSending] = useState(false)
  const { fieldErrors, formError, clearErrors, showErrors, clearFieldError } = useFormErrors(FIELDS)
  const emailRef = useRef(null)
  const passwordRef = useRef(null)

  async function handleSubmit(event) {
    // Le formulaire est envoyé par JavaScript, sans recharger la page.
    event.preventDefault()
    if (isSending) return // second envoi ignoré, voir RegisterForm.jsx
    clearErrors()
    setIsSending(true)
    try {
      await logIn({ email, password })
      // Réussi : pas de setIsSending(false), l'écran qui entoure le
      // formulaire se redessine avec le membre connecté et le quitte.
    } catch (error) {
      showErrors(splitFormErrors(error, FIELDS), { email: emailRef, password: passwordRef })
      setIsSending(false)
    }
  }

  // noValidate : nos messages, écrits sous chaque champ et lus par les
  // lecteurs d'écran, remplacent les bulles d'erreur du navigateur.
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
        autoComplete="current-password"
        value={password}
        onChange={(value) => {
          setPassword(value)
          clearFieldError('password')
        }}
        error={fieldErrors.password}
        inputRef={passwordRef}
      />
      <button type="submit" className="button-primary" aria-disabled={isSending}>
        {isSending ? 'Connexion…' : 'Se connecter'}
      </button>
      {children}
    </form>
  )
}
