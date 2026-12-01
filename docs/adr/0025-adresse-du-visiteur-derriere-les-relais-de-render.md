# ADR-0025 : l'adresse du visiteur se lit en ne croyant qu'un nombre fixe de relais, réglé par `TRUST_PROXY_HOPS`, et à zéro par défaut

Date : 1er décembre 2026 (ELS-93), complété le même jour par la mesure en ligne (ELS-102). Statut : accepté. Remplace, dans l'[ADR-0023](0023-titres-en-cours-des-l-ouverture-d-un-ecran.md) (décision 4), le réglage `trust proxy` à `true` et la coupure du contrôle d'`express-rate-limit`. Le reste de l'ADR-0023 tient : 300 demandes par minute et par adresse IP, 429 au-delà.

C'est une **correction de sécurité** (`fix`), autorisée pendant le gel : ce n'est pas une exception au PRD.

## Contexte

La route `GET /api/stations/:id/now-playing` est limitée à 300 demandes par minute et par adresse IP (ELS-90). Pour connaître l'adresse du visiteur, Express lit l'en-tête `X-Forwarded-For`.

**Ce qu'est cet en-tête.** Un *relais* (en anglais *proxy*) est un serveur qui reçoit la demande du navigateur et la transmet à un autre serveur. Chez Render, plusieurs relais se trouvent entre le navigateur et l'API. Chacun ajoute **à la fin** de `X-Forwarded-For` l'adresse d'où il a reçu la demande. Le navigateur, ou un script, peut aussi écrire cet en-tête lui-même **avant** de l'envoyer : ses entrées se retrouvent alors **au début**.

```
le client écrit :      X-Forwarded-For: 6.6.6.6                          ← inventé
le relais 1 ajoute :   X-Forwarded-For: 6.6.6.6, 203.0.113.7             ← le visiteur, vu par Render
le relais 2 ajoute :   X-Forwarded-For: 6.6.6.6, 203.0.113.7, 10.0.0.5   ← le relais 1
l'API reçoit la connexion du relais 2. Avec 2 relais crus, elle lit 203.0.113.7.
```

Depuis ELS-90, `app.set('trust proxy', true)` faisait lire à Express **la première** entrée : celle que le client peut inventer. Un script pouvait donc changer de fausse adresse à chaque demande et ne jamais être freiné. `validate: { trustProxy: false }` faisait taire l'avertissement d'`express-rate-limit` qui signale ce réglage.

## Ce qui est établi, et ce qui reste une hypothèse

Mesures faites le 30 novembre 2026 vers 23 h 35 (heure de Paris), en lecture seule, avec `curl` : une vingtaine de demandes en tout, sur la préproduction (version d'ELS-90).

**Établi :**

1. **L'API est joignable directement**, à `https://elsewhere-api-ypk5.onrender.com` (l'adresse de la réécriture de `render.yaml`), en plus du chemin normal par le site statique `https://elsewhere-web-ifej.onrender.com/api/…`. Il y a donc **deux chemins**.
2. **Les deux chemins passent par Cloudflare puis par Render** : réponses avec `server: cloudflare`, `cf-ray` et `x-render-origin-server: Render`.
3. **Par le site statique, la demande traverse deux étages de Render** : la réponse porte **deux** en-têtes `rndr-id`, un seul en direct.
4. **Render ajoute à `X-Forwarded-For` sans effacer ce que le client a écrit**, sur les deux chemins : avec un `X-Forwarded-For: 203.0.113.7` inventé, le compteur repart à 299 (un compteur neuf) ; avec une autre adresse inventée, encore 299. La faille est donc réelle en ligne.
5. **La réécriture du site statique transmet l'adresse du visiteur** : sans en-tête inventé, une demande par le site statique et une demande directe partagent le même compteur (299, 298, puis 297, 296 en direct, puis 295 par le site). La première entrée est donc la vraie adresse du poste, sur les deux chemins.
6. **La documentation officielle de Render ne dit rien** de `X-Forwarded-For`, `True-Client-IP`, `CF-Connecting-IP`, ni du réglage `trust proxy` d'Express (pages lues : *Web services*, *Redirects and rewrites*, *Static sites*, *Environment variables*, *Inbound IP rules*). Elle dit seulement que « le répartiteur de Render termine le HTTPS puis transmet la demande au service ».

**Établi depuis, par la mesure du 1er décembre 2026 (ELS-102, section ci-dessous) :**

7. **Le nombre d'entrées que Render ajoute sur chaque chemin** : **6** par le site statique, **3** en direct. C'était la principale hypothèse de cet ADR ; l'intuition du point 3 (plus de relais par le site statique) est confirmée.

**Hypothèse, toujours pas mesurée :**

- **Les en-têtes `CF-Connecting-IP` ou `True-Client-IP`** : on ne sait ni s'ils arrivent à l'API, ni, par le site statique, s'ils portent l'adresse du visiteur ou celle du relais du site statique.

## Décision

### 1. Express ne croit qu'un nombre fixe de relais : `TRUST_PROXY_HOPS`

`app.js` règle `trust proxy` sur un **nombre** N, celui des relais de Render : les N dernières entrées de `X-Forwarded-For` sont celles que ces relais ont écrites, et la première d'entre elles (la N-ième en partant de la fin), écrite par le premier relais, est l'adresse du visiteur. Express prend celle-là ; ce que le client a écrit avant n'est jamais lu.

- Le nombre vient de la variable d'environnement **`TRUST_PROXY_HOPS`**, lue et vérifiée au démarrage par `api/src/config/proxy.js` (Zod) : un entier de 0 à 10, écrit en chiffres seulement (0 à 5 dans la première version d'ELS-93 ; le plafond passe à 10 avec ELS-102, voir la mesure ci-dessous).
- **Une valeur invalide arrête le serveur au démarrage** (`true`, `abc`, `-1`, `1.5`, `11`…), avec un message qui nomme la variable. Render garde alors l'ancienne version en ligne. `true` est refusé exprès : c'est le réglage qui croit le client.
- **Par défaut, 0 : aucun relais n'est cru**, et l'adresse est celle de la connexion. C'est la valeur sûre : elle ne croit jamais le client. En ligne, son défaut est que tous les visiteurs partagent alors un seul compteur (celui du dernier relais) : il faut donc régler la variable sur Render (section 4).
- **Avec 0, Express reçoit `false`**, pas `0` : `express-rate-limit` signale alors dans le journal, à la première demande du titre en cours après le démarrage, un `X-Forwarded-For` reçu sans relais cru (`ERR_ERL_UNEXPECTED_X_FORWARDED_FOR`). C'est le signe, dans les journaux de Render, que la variable n'est pas réglée.

### 2. L'avertissement d'`express-rate-limit` est rétabli

`validate: { trustProxy: false }` est retiré de `now-playing-rate-limit.js` : la bibliothèque contrôle de nouveau le réglage. Avec un nombre, elle ne dit rien ; avec `true`, elle signalerait la faille. Deux tests le vérifient.

### 3. Sur les deux chemins, on règle le nombre du chemin par le site statique

L'interface passe toujours par le site statique : c'est ce chemin qui doit donner la bonne adresse. `TRUST_PROXY_HOPS` prend donc **le nombre d'entrées mesuré sur ce chemin** (N site).

- **Si le chemin direct en ajoute autant** : aucune faille, sur aucun chemin.
- **S'il en ajoute moins** (le plus probable, d'après les deux `rndr-id`) : un script qui appelle l'API **directement** peut encore choisir son adresse, en écrivant lui-même autant de fausses entrées qu'il en manque. **Limite connue, assumée** : elle ne touche que ce chemin, que l'interface n'utilise pas ; et la vraie barrière du serveur reste celle de l'ADR-0010 (10 lectures de flux simultanées au plus, une par station toutes les 25 secondes), qui ne dépend d'aucune adresse. Aucune autorisation ne dépend de l'adresse IP (la limite des essais de connexion compte par e-mail).
- **S'il en ajoute plus** : en direct, l'adresse lue serait celle d'un relais, et tous les appels directs partageraient un compteur. Sans effet sur l'interface.

Fermer le chemin direct n'est pas possible sur l'offre de Render utilisée : un service web y a toujours son adresse publique `onrender.com`.

### 4. Un diagnostic, coupé par défaut, pour mesurer le nombre : `LOG_PROXY_HOPS`

Le nombre de relais ne se mesure que dans l'API. `LOG_PROXY_HOPS=true` branche `middlewares/log-proxy-hops.js`, qui ne note que les demandes marquées d'un repère `?relais=<étiquette>` (lettres minuscules, 12 au plus ; toute autre valeur est ignorée) : `[relais] site : X-Forwarded-For contient 2 adresse(s)`.

- **Un repère, pour lire sans se tromper** : le contrôle de santé de Render (`/api/health`) et les vrais visiteurs n'en ont pas ; une demande marquée `?relais=site` par le site statique et une `?relais=direct` en direct donnent deux lignes qui disent chacune leur chemin.
- **Aucune donnée personnelle** : l'étiquette et le nombre, jamais une adresse. L'étiquette, faite de lettres seulement, ne peut écrire dans le journal ni adresse ni fausse ligne. Un test le vérifie.
- On compte les entrées de l'en-tête plutôt que `req.ips` : `req.ips` ne garde que les relais déjà crus, il dépend donc du réglage qu'on cherche à mesurer.
- **20 lignes au plus** depuis le démarrage : n'importe qui peut ajouter le repère, il ne peut pas remplir le journal.

**Le déroulé de la mesure** (commandes exactes des deux chemins, que faire si les deux nombres diffèrent, retrait de `LOG_PROXY_HOPS`) est dans [`docs/mise-en-production.md`, section 7](../mise-en-production.md#7-vérifier-la-version-en-ligne-après-chaque-mise-en-ligne) : c'est la seule source. Les nombres mesurés sont notés ci-dessous.

### 5. Mesure du 1er décembre 2026 : 6 relais, valeur retenue 6 (ELS-102)

Mesure faite en ligne par le coordinateur, selon la section 7 de `docs/mise-en-production.md`, avec `LOG_PROXY_HOPS=true` : **4 demandes par le site statique** (repères `site`, `sitedeux`, `sitetrois`, `sitequatre`) et **2 en direct** (`direct`, `directdeux`). Le journal de Render a donné :

```
[relais] site : X-Forwarded-For contient 6 adresse(s)
[relais] direct : X-Forwarded-For contient 3 adresse(s)
[relais] sitedeux : X-Forwarded-For contient 6 adresse(s)
[relais] sitetrois : X-Forwarded-For contient 6 adresse(s)
[relais] sitequatre : X-Forwarded-For contient 6 adresse(s)
[relais] directdeux : X-Forwarded-For contient 3 adresse(s)
```

- **N = 6** par le site statique, **M = 3** en direct, **stables** sur les 6 demandes. Aucune adresse n'a été notée : le diagnostic n'écrit que l'étiquette et le nombre.
- **Valeur retenue : `TRUST_PROXY_HOPS` = 6**, le nombre du chemin de l'interface (décision 3). Elle se règle sur le tableau de bord de Render, pas dans `render.yaml`.
- **Le plafond passe de 5 à 10.** Avec 5, la valeur mesurée était refusée et l'API n'aurait pas démarré : tous les visiteurs seraient restés sur un seul compteur. 10 laisse de la marge si Render ajoute un étage, sans accepter un nombre absurde (une faute de frappe comme `60` reste refusée). Un test montre qu'avec 6 relais crus, des entrées écrites par le client au début de l'en-tête ne changent pas le compteur.
- **Limite connue du chemin direct (cas M < N de la décision 3)** : en appelant l'API par son adresse `onrender.com`, Render n'écrit que 3 entrées ; un script peut en écrire **3 fausses** de plus au début de l'en-tête et choisir ainsi l'adresse que l'API lira, donc changer de compteur à chaque demande. Cette limite est assumée : l'interface n'utilise pas ce chemin, aucune autorisation ne dépend de l'adresse IP, et **la vraie barrière reste le plafond de 10 lectures de flux simultanées** du service ([ADR-0010](0010-titre-releve-pendant-l-ecoute.md)), qui ne dépend d'aucune adresse.
- **La mesure est à refaire si Render change son réseau** (un nombre différent dans le journal, ou la vérification de la limite qui échoue) : même déroulé, section 7.

## Options écartées

- **`trust proxy` à `true`** (ADR-0023) : croit le client, c'est la faille corrigée ici.
- **Un en-tête posé par Render ou Cloudflare** (`True-Client-IP`, `CF-Connecting-IP`) : non documenté par Render, et on ne peut ni vérifier qu'il arrive à l'API, ni, par le site statique, qu'il porte l'adresse du visiteur et non celle du relais du site. Le croire sans preuve referait la même erreur. À reconsidérer si le diagnostic montre un jour qu'un tel en-tête est fiable.
- **Une liste de sous-réseaux de confiance** : les adresses des relais internes de Render ne sont pas publiées ; celles de Cloudflare le sont, mais on ignore lesquelles apparaissent dans la chaîne. Une liste fausse croirait trop ou trop peu, sans qu'on le voie.
- **Écrire un nombre dans `render.yaml` dès cette PR** : il serait deviné, pas mesuré. Trop petit, tous les visiteurs partageraient un compteur ; trop grand, le client choisirait de nouveau son adresse.
- **Fermer l'accès direct à l'API** (un en-tête secret ajouté par la réécriture, que l'API exigerait) : la documentation de Render ne prévoit, pour un site statique, que des en-têtes de **réponse** ; rien n'indique qu'une réécriture puisse ajouter un en-tête à la demande.

## Conséquences

- **Un `X-Forwarded-For` écrit par le client ne change plus l'adresse vue par la limite**, dès que `TRUST_PROXY_HOPS` est réglé : testé avec un, deux et six relais (`api/src/routes/stations-routes.test.js`).
- **La limite reste telle quelle** : 300 demandes par minute et par adresse, 429 dans le format commun, avant la validation.
- **Valeur en ligne : 6** (mesure du 1er décembre 2026, décision 5), à régler sur Render après la fusion d'ELS-102 : avant, l'API refusait 6.
- **Tant que la variable n'est pas réglée en ligne**, tous les visiteurs partagent un compteur de 300 par minute, et le journal le signale (`ERR_ERL_UNEXPECTED_X_FORWARDED_FOR`). À régler **avant la soutenance du 14 décembre** : avec 60 titres par écran, cinq visiteurs en une minute suffiraient à vider ce compteur commun.
- **`req.secure`, `req.protocol` et `req.hostname`** ne croient plus, eux aussi, que les N derniers relais : aucun code ne les lit (ADR-0023, inchangé).
- **Les tests de l'API choisissent leur réglage** : `createApp` reçoit `env` (par défaut `process.env`), et les tests de la limite passent `TRUST_PROXY_HOPS=1`, le client des tests jouant le dernier relais.
- **Le diagnostic est temporaire** : il peut rester dans le code, coupé ; s'il ne sert plus après la mesure, un ticket pourra le retirer.
