# ADR-0013 : tests de bout en bout avec Playwright, sur une base jetable, avec le son simulé

Date : 29 novembre 2026 (ELS-28). Statut : accepté.

## Contexte

Les tests existants vérifient chaque couche séparément : `node:test` pour l'API (dont les routes sur une base jetable, ADR-0002), Vitest et Testing Library pour l'interface, sans réseau. Rien ne prouvait encore que **le parcours principal marche dans un vrai navigateur**, de l'écran à la base : écouter sans compte, garder un moment, créer son compte, retrouver le moment dans son passeport. Le titre CDA demande aussi de « préparer et exécuter les plans de tests », sécurité comprise, avec une preuve lisible par le jury. Le PRD (story C13) veut ces tests à chaque push, et aucun déploiement si l'un d'eux échoue.

Quatre questions techniques étaient à trancher : l'outil, la base utilisée, le son et le titre (qui viennent de radios extérieures), et la place de ces tests dans l'intégration continue.

## Décision

1. **Playwright, avec Chromium seulement**, dans un dossier `e2e/` à la racine, qui a son propre `package.json`. Playwright pilote un vrai navigateur, sait simuler un écran de téléphone (390 px, toucher) et produit un rapport HTML avec captures et traces des échecs. Le dossier séparé garde l'interface (`web/`) et l'API (`api/`) libres de cet outil lourd (un navigateur entier) et montre au jury que ces tests traversent les deux.
2. **Une base jetable, comme les tests de l'API.** Avant les tests, `e2e/servers/start-api.js` crée un schéma PostgreSQL au nom tiré au hasard chez Supabase, avec l'outil d'ADR-0002 (`startTestDatabase`), y joue les migrations, puis y écrit un petit jeu de données (`e2e/support/test-data.js`) : trois lieux, six stations, leurs thèmes. Aucun appel à Radio Browser. À l'arrêt, Playwright envoie le signal SIGTERM et le schéma est effacé. Sans `DATABASE_URL`, aucun serveur ne démarre et chaque test est marqué « sauté » avec la raison, comme les tests de base de l'API.
3. **La vraie application, servie comme en ligne.** L'API est la vraie (`createApp`), sur un port réservé (3100). L'interface est construite (`vite build`) puis servie par `vite preview` (port 4173), qui relaie `/api` vers l'API de test comme Render le fait en ligne. Seule l'adresse du relais devient réglable (`API_PROXY_TARGET` dans `web/vite.config.js`).
4. **Le son est simulé dans le navigateur.** Un script injecté avant l'application remplace `play()` des éléments `<audio>` : il note l'adresse du flux demandée et envoie l'événement `playing`, comme un vrai flux quand le son arrive. Tout le reste du lecteur tourne sans changement. Les adresses des flux de test sont en `.invalid` (domaine qui n'existe nulle part), et toute requête vers elles est coupée. Un seul test garde le **vrai** élément audio : celui des en-têtes, qui sert un son WAV muet à la place du flux pour prouver que la politique de contenu laisse passer le son.
5. **Le titre est lu par un faux client ICY, côté API.** Plutôt que d'intercepter `GET /api/stations/:id/now-playing` dans le navigateur, le lanceur fabrique l'API avec un faux `readStreamTitle` qui répond le texte prévu pour chaque flux de test. Ainsi tout le chemin du titre est réel : classification (`title-classifier.js`), écriture en base, règle des 5 minutes, puis, au moment de garder, comparaison du titre vu et du titre frais par le serveur (ADR-0011).
6. **Un troisième travail en CI, « Bout en bout ».** Il installe les trois dossiers et Chromium, lance les tests avec le secret `DATABASE_URL`, puis publie le rapport HTML de Playwright en artefact (`rapport-playwright`), même quand un test échoue. Les deux travaux existants ne changent pas. Les tests tournent en série (un seul navigateur à la fois), et un test qui échoue en CI est rejoué une fois.
7. **En-têtes de sécurité.** L'API reçoit `helmet`, **sans politique de contenu** (CSP) : elle renvoie du JSON, que le navigateur n'exécute pas ; et une CSP stricte rendrait illisible sa page de documentation `/api/docs/` (Swagger UI, ELS-29), qui écrit des styles dans la page. Sa `Referrer-Policy` est celle de l'interface (`strict-origin-when-cross-origin`) : une seule politique pour tout le site, même si Render ajoute les en-têtes de `render.yaml` aux réponses relayées sous `/api/*`. L'interface reçoit dans `render.yaml` une CSP stricte (`script-src 'self'`, sans `unsafe-inline`) qui autorise le son de n'importe quelle radio en HTTPS (`media-src 'self' https:`). Comme `vite preview` ne lit pas `render.yaml`, le test des en-têtes lit ce fichier et ajoute lui-même ces en-têtes à chaque page.

## Options écartées

- **Cypress** : bien connu, mais il ne pilote qu'un onglet à la fois, ce qui complique le test de deux membres connectés en même temps (deux navigateurs séparés, chacun avec ses cookies) ; son rapport HTML demande un module en plus.
- **Playwright dans `web/`** : un dossier de moins, mais les tests ne sont pas des tests de l'interface seule ; et le navigateur de Playwright aurait été installé à chaque contrôle de l'interface.
- **Une base PostgreSQL locale dans la CI** (service Docker) : plus rapide et hors ligne, mais une seconde base à tenir à la même version que Supabase. ADR-0002 l'avait déjà écartée.
- **Écouter de vraies radios** : impossible à rendre fiable (radio hors ligne, autre morceau, pas de carte son sur la machine de CI), et contraire à la règle « jamais d'appel extérieur dans un test ».
- **Intercepter le titre dans le navigateur** : plus simple, mais le serveur n'aurait jamais lu ce titre, et le moment aurait été gardé sans titre ; on n'aurait pas testé la règle « titre frais égal au titre vu ».
- **Tester contre la préproduction en ligne** : hors périmètre ; les tests y écriraient dans la vraie base.

## Conséquences

- Le rapport HTML de la CI est la preuve du ticket : chaque test y porte un nom qui dit ce qu'il prouve, ses étapes, et en cas d'échec une capture et une trace. Il ne contient ni l'adresse de la base ni aucun secret.
- Les tests de bout en bout ont trouvé un défaut dès leur premier passage : un nom sans espace plus large que l'écran élargissait la page sur téléphone, et le mini-lecteur n'était plus touchable. Corrigé dans `web/src/index.css` (`overflow-wrap: break-word`).
- Le parcours dure quelques secondes ; le travail complet, quelques minutes, surtout pour installer Chromium.
- Ce qui n'est pas testé automatiquement : le son réel des radios, les vrais téléphones (ELS-65, à la main par Gabriel), et le comportement réel de Render avec les en-têtes de `render.yaml`. Voir `docs/plan-de-tests.md`.
- Pire cas, non documenté par Render : s'il applique la règle `/*` de `render.yaml` aux réponses relayées sous `/api/*`, la CSP du site bloque les styles que Swagger UI écrit dans `/api/docs/` (page lisible, mise en forme partielle, aucun script bloqué). Choix : la politique du site n'est pas affaiblie, et un test vérifie ce pire cas. À vérifier en préproduction après la mise en ligne de `render.yaml` : `curl -I https://elsewhere-web-ifej.onrender.com/api/docs/` (présence ou non de `Content-Security-Policy`).
- Pour que le déploiement soit bloqué par ces tests, le contrôle « Bout en bout (Playwright) » doit être ajouté aux contrôles exigés de la protection de `main` sur GitHub (réglage à faire par Gabriel).
