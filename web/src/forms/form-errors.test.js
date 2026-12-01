// Tests des phrases tutoyées des formulaires de la colonne passeport
// (ELS-106). FAMILIAR_FORM prend pour clé la phrase vouvoyée exacte : si
// quelqu'un change cette phrase dans api-client.js ou form-errors.js, la
// clé ne correspond plus et la version tutoyée disparaît sans bruit. Ce
// test produit chaque phrase pour de vrai et l'échec le dit tout de suite.
import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiRequest } from '../api/api-client.js'
import { FAMILIAR_FORM, familiarFormError, splitFormErrors } from './form-errors.js'

// Reçoit une fonction asynchrone qui doit échouer. Renvoie le message de
// l'erreur, tel que le formulaire l'afficherait.
async function messageOf(failing) {
  try {
    await failing()
  } catch (error) {
    return error.message
  }
  throw new Error('la requête aurait dû échouer')
}

// Les phrases que l'interface produit elle-même, chacune par son vrai chemin.
async function producedMessages() {
  // Réseau coupé : fetch échoue avant toute réponse.
  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
  const network = await messageOf(() => apiRequest('/auth/login', { method: 'POST', body: {} }))
  // Une réponse d'erreur qui ne vient pas de notre API (page HTML d'un relais).
  vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>502</html>', { status: 502 })))
  const badServer = await messageOf(() => apiRequest('/auth/login', { method: 'POST', body: {} }))
  vi.unstubAllGlobals()
  // Une erreur qui n'est pas une ApiError (bogue dans le code).
  const unexpected = splitFormErrors(new Error('bogue'), ['email']).formError
  // Une erreur de champ : la phrase de tête.
  const fieldError = new ApiError(400, 'Requête invalide', [{ location: 'body', field: 'email', message: 'Adresse e-mail invalide' }])
  const summary = splitFormErrors(fieldError, ['email']).formError
  return [network, badServer, unexpected, summary]
}

describe('FAMILIAR_FORM : chaque phrase vouvoyée a sa version tutoyée', () => {
  it('chaque clé est une phrase réellement produite, et chaque phrase produite a sa clé', async () => {
    const produced = await producedMessages()
    expect(Object.keys(FAMILIAR_FORM).sort()).toEqual([...produced].sort())
  })

  it('familiarFormError tutoie chaque phrase produite, et laisse les autres telles quelles', async () => {
    for (const message of await producedMessages()) {
      const familiar = familiarFormError(message)
      expect(familiar).not.toBe(message)
      expect(familiar).not.toMatch(/\b(vous|votre|vos|réessayez|vérifiez|corrigez)\b/i)
    }
    // Un message de l'API tutoie déjà : inchangé.
    expect(familiarFormError('Trop de tentatives de connexion. Réessaie dans 15 minutes.')).toBe(
      'Trop de tentatives de connexion. Réessaie dans 15 minutes.',
    )
    expect(familiarFormError('')).toBe('')
  })
})
