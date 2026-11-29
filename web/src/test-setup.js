// Rôle : préparation commune à tous les tests de l'interface, chargée par
// Vitest avant chaque fichier de test (voir vite.config.js).
import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Délai des recherches asynchrones (findBy…, waitFor) : 3 secondes au lieu
// de 1 par défaut. Un écran privé enchaîne deux réponses simulées (/me, puis
// ses données) : sur une machine chargée, ou au premier lancer à froid, il
// dépassait parfois 1 seconde, et le test échouait sans défaut de l'écran
// (vu 1 fois sur 12 séries lancées en parallèle, ELS-30). Ce n'est pas une
// nouvelle tentative : une attente plus longue, toujours sous le délai de
// 5 secondes d'un test Vitest, et un vrai défaut échoue toujours.
configure({ asyncUtilTimeout: 3000 })

// Après chaque test : on retire l'écran affiché, on rend le vrai fetch et
// on vide sessionStorage (moment en attente, ELS-26), pour qu'un test ne
// déborde jamais sur le suivant.
afterEach(() => {
  cleanup()
  sessionStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
