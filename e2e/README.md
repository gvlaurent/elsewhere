# Tests de bout en bout d'Elsewhere

Playwright démarre la vraie API (sur un schéma jetable : chez Supabase en local, sur la base PostgreSQL de la CI en CI) et l'interface construite, puis pilote Chromium comme le ferait un auditeur. Choix et fonctionnement : [ADR-0013](../docs/adr/0013-tests-de-bout-en-bout-avec-playwright.md). Liste des tests et ce que chacun prouve : [`docs/plan-de-tests.md`](../docs/plan-de-tests.md).

## Lancer les tests

Il faut `DATABASE_URL` dans `api/.env` (voir `api/.env.example`). Sans elle, les tests qui ont besoin du navigateur sont **sautés avec un message**, pas en échec.

```bash
cd api && npm install && cd ../web && npm install && cd ../e2e && npm install
npx playwright install chromium   # la première fois : le navigateur des tests
npm test                          # lance tout
npm run report                    # ouvre le rapport HTML du dernier lancement
npm run test:ui                   # mode visuel : suivre chaque étape à l'écran
```

## Les ports

Playwright démarre deux serveurs, sur deux ports réservés aux tests, différents de ceux du développement (3000 et 5173) : on peut lancer les tests pendant que l'application tourne.

| Variable | Port par défaut | Ce qui l'utilise |
| --- | --- | --- |
| `E2E_API_PORT` | 3100 | l'API de test (`servers/start-api.js`), et le relais `/api` de `vite preview` vers elle |
| `E2E_WEB_PORT` | 4173 | l'interface construite (`vite preview`), et l'adresse que le navigateur ouvre |

Les deux sont lues une seule fois, dans `support/environment.js` ; tout le reste les reçoit de là (ELS-117, [ADR-0028](../docs/adr/0028-base-postgresql-dans-la-ci-et-ports-de-bout-en-bout-reglables.md)). Une valeur qui n'est pas un port (lettres, 0, plus de 65535) arrête les tests tout de suite, avec un message qui nomme la variable.

**Deux séries en même temps** (deux agents, chacun dans son worktree) : chacun choisit ses ports.

```bash
# Dans le premier worktree : les ports par défaut
cd e2e && npm test

# Dans le second, au même moment : d'autres ports
cd e2e && E2E_API_PORT=3200 E2E_WEB_PORT=4273 npm test
```

Les ports se donnent dans la commande, pas dans `api/.env` : ce fichier est lu après le choix des ports, et il sert aussi à l'API du développement.

Deux séries dans **le même dossier** se gêneraient quand même, ports différents ou non : elles construisent l'interface dans le même `web/dist` et écrivent le même rapport `playwright-report/`. Un dossier par série.

## En CI

Le travail « Bout en bout (Playwright) » de `.github/workflows/ci.yml` garde les ports par défaut : chaque CI a sa propre machine. Il ne touche pas Supabase : il démarre sa propre base PostgreSQL 17 sur cette machine (service `postgres`), et `DATABASE_URL` pointe vers elle (ELS-117, ADR-0028). En local, la base reste celle de `api/.env`.
