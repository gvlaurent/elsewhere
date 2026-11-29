// Rôle : configure Vite, l'outil qui sert l'interface pendant le développement
// (npm run dev) et prépare la version finale dans dist/ (npm run build).
// Configure aussi Vitest (npm test), qui lit ce même fichier.
import process from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Documentation des options : https://vite.dev/config/
// L'adresse de l'API locale. Par défaut celle de « npm run dev » dans api/ ;
// les tests de bout en bout (e2e/, ELS-28) en démarrent une autre, sur un
// autre port, et la donnent ici par la variable API_PROXY_TARGET.
const apiProxy = {
  '/api': process.env.API_PROXY_TARGET ?? 'http://localhost:3000',
}

export default defineConfig({
  plugins: [react()],
  server: {
    // En développement, l'interface appelle /api/… sur sa propre adresse
    // (localhost:5173) et Vite transmet à l'API locale. En ligne, Render fait
    // la même chose (render.yaml) : le code de l'interface ne change pas.
    proxy: apiProxy,
  },
  // « vite preview » sert la version construite (dist/), comme Render : les
  // tests de bout en bout s'en servent, avec le même relais vers l'API.
  preview: {
    proxy: apiProxy,
  },
  test: {
    // jsdom imite un navigateur dans Node : document, formulaires, clavier.
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.js'],
  },
})
