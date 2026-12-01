# Elsewhere

Discover radio stations from all over the world, and keep track of what you listen to.

> **Status: in progress.** Built solo, end to end, by Gabriel Laurent. A first usable version is due on December 14, 2026; the complete version is my project for the French state qualification in application development (RNCP37873, level 6) in March 2027. The feature freeze planned until then was lifted on December 1, 2026 for the Atlas redesign (the map at the centre and a single passport, [ADR-0026](docs/adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md), in French), which is being built now.

<p>
  <img src="docs/images/atlas-ecoute-1440x900.png" width="56%" alt="Elsewhere on a computer: a dotted world map fills the left side, with search and theme chips above it and one small circle per city; Lagos is selected in magenta. On the right, the dark passport column shows the Listen view: Lagos, Nigeria, 20 h 25, the station Eko Highlife with Title not sent by the station, a pause button, Next station, Elsewhere, and Moment stamped; below, this week's stamps: Lagos, Dakar, Lima and Seoul">
  <img src="docs/images/els-78-ecrans.png" width="42%" alt="Elsewhere on a phone: the pixel-art entry screen with its radio tower, the places with the pixel world map and each country's pixel flag, the player with its glowing play button, and the passport">
</p>

*Left, on a computer, since the Atlas redesign ([ADR-0026](docs/adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md), in French): the map is the screen. You click a city to hear one of its live stations; the passport column on the right holds everything else, one view at a time, and a mini player keeps the sound going outside the Listen view. Right, on a phone: the entry screen, the places, the player and the passport, in the pixel-art look of the first prototype ([ADR-0015](docs/adr/0015-habillage-pixel-art-et-ecran-d-entree.md), in French), until the phone drawer of the redesign lands. Computer screenshots use simulated data: the real list of 196 places, test stations, and extra moments in other cities; a station that sends no title shows "Titre non transmis par la radio", never an invented one. The screens, the navigation map and the accessibility choices are described in [`docs/els-7-maquettes.md`](docs/els-7-maquettes.md) and [`docs/accessibilite.md`](docs/accessibilite.md) (in French).*

**The passport column on a computer, view by view** (1440 × 900):

| Closed passport (first visit) | Listen, with this week's stamps | Passport |
| --- | --- | --- |
| <img src="docs/images/atlas-passeport-ferme-1440x900.png" alt="The closed passport: the map with a suggested city, and in the column the Elsewhere emblem, the tagline, a Listen button naming a city where it is evening, and the hint to touch a city on the map"> | <img src="docs/images/atlas-ecoute-1440x900.png" alt="The Listen view: Lagos playing Eko Highlife, Title not sent by the station, Moment stamped, and four stamps for this week"> | <img src="docs/images/atlas-passeport-1440x900.png" alt="The Passport view: this week's stamps, then every country with its number of moments and the date of the last one, and at the bottom the totals: 6 countries visited, 6 moments kept"> |
| **My moments** | **Account** | **Sign in** |
| <img src="docs/images/atlas-mes-moments-1440x900.png" alt="My moments: six stamped moments, newest first, each with a round country stamp, the station, the city, the local date and time, Title not sent, and a bin button"> | <img src="docs/images/atlas-compte-1440x900.png" alt="The Account view: the account holder's e-mail, the consent date and a Sign out button, with the mini player at the bottom"> | <img src="docs/images/atlas-connexion-1440x900.png" alt="The Sign in view: two tabs, Sign in and Create my passport, the e-mail and password fields and the pink Sign in button, with the mini player still playing at the bottom"> |

## What it does today

Built, tested and deployed to preproduction from `main` (<https://elsewhere-web-ifej.onrender.com>), all without an account unless stated:

- **Places**: the capital of 194 countries (from Natural Earth; the cases left out, such as Palestine and Nauru, are listed in [ADR-0019](docs/adr/0019-capitale-de-chaque-pays-carte-dense-et-tirage-par-l-api.md)) plus six hand-picked places (Dakar, Lagos, Accra, Bogotá, Istanbul, Lisbon): 196 places, sorted by country, each with its local time and its number of live stations. Only places with at least one live station are shown (138 of 196 in a test import on 29 November 2026). On a phone, a search field filters the list as you type, by place or country name in French, ignoring accents and capitals ("dak" or "senegal" finds Dakar; ELS-92). On a computer, each place is a circle on a dotted world map: click it (or press Enter) to hear one of its stations (ELS-98).
- **Live board** of a place: each station with what it is playing now, shown only if the title was read less than 5 minutes ago, otherwise "title unavailable".
- **Stations that give their titles** (behind the scenes): the station import reads each station's stream once, and again every 30 days, and records whether it gives a real "Artist – Title" (ELS-89). Nothing changes on screen yet: this prepares showing titles as soon as a place opens (ELS-90).
- **Themes**: a closed list of 11 music themes (highlife, cumbia, fado…), the stations of each theme, and a neighbor theme when one is empty.
- **Player**: plays a station straight from its stream, moves to the next station of the place or theme you came from, explains a broken stream, and shows the station on the phone's lock screen.
- **Ailleurs** (formerly Surprise me), in the Listen view: the API picks a place that has live stations, then one of its stations; the draw is fetched ahead, so the sound starts during the click.
- **Accounts**: sign up with an explicit consent box, log in, log out.
- **Keep a moment** (station, place, local time, title if known), even without an account: you sign up on the way and nothing is retyped.
- **Passport** (members only, private): your moments grouped by country, and deleting a moment.

## Planned

In the product requirements ([`docs/prd.md`](docs/prd.md), in French), not built yet:

- Personal lists of stations ("morning", "jazz of the world"), private to their owner
- Reporting a dead station, and an admin role to hide or restore it
- A nightly refresh of the station catalog from the directory
- Password reset by e-mail, changing your e-mail or password
- Exporting all your data in one file, and deleting your account with all its data
- Shortcuts to the places and themes you already explored, and a "search this title" link to YouTube or Spotify
- A place guide (a chatbot that answers questions about a place), set aside until after the first version (ELS-27)
- The "Atlas" redesign, on a computer and on a phone (ELS-95, [ADR-0026](docs/adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md), in French; the feature freeze is lifted for it): the world map in the middle, where you tap a city to listen, and one passport panel with five views (Listen, Passport, My moments, Account, Log in), a right column on a computer and a bottom drawer with three heights on a phone, with a Map / List switch. One audio element shared by every view, so the sound never stops; same addresses, same API and database. Mockups in [`docs/design/atlas/`](docs/design/atlas/README.md)

## One product rule: never a fake title

If a stream doesn't say what is playing, Elsewhere shows nothing rather than guessing.

Before building the player and the history, I tested whether stations actually send the artist and title. On 20 well-rated stations across five continents, only 6 sent a real title (30%), talk stations never did, and one automatic rule let a playlist name pass as a song. The decision and the full results are in [`docs/els-5-metadonnees-icy.md`](docs/els-5-metadonnees-icy.md) (in French), and the test can be rerun with [`scripts/test-icy-metadata.js`](scripts/test-icy-metadata.js).

## Stack

- **API**: Node.js and Express, in layers: routes, controllers, services, data access
- **Interface**: React with Vite
- **Database**: PostgreSQL hosted on Supabase, used as a database only. Authentication, access rules and validation are written in the Express API.
- **Station data**: the public [radio-browser.info](https://www.radio-browser.info/) directory

## Architecture

The browser only talks to Elsewhere's own API, and only the API talks to the database. Audio is the one exception: the player reads each station's stream directly, without a relay.

```mermaid
flowchart LR
    W["Interface<br/>React + Vite<br/>(sign-up, log-in, places<br/>with local time, live board,<br/>themes, passport, my moments;<br/>other screens next)"]:::code
    W --- E78r["Pixel-art look of the prototype<br/>(ELS-78): CSS variables, pixel world map<br/>from Natural Earth, pixel flags of<br/>each station's country, entry<br/>screen once per session on a phone"]:::code
    W --- R79r["Desktop layout (ELS-79, replaced by<br/>ELS-97): from 1024 px, the tab bar was<br/>a side menu, the mini-player a play bar"]:::code
    W --- E80r["Desktop places page (ELS-80): pixel<br/>world map, place and station menus,<br/>Listen, Surprise me; entry screen<br/>on every visit"]:::code
    W --- E85r["Pixel flags of every country (ELS-85):<br/>made from flag-icons (MIT) by a script,<br/>static files loaded on demand"]:::code
    E80r --- E70r["Dense map (ELS-70): one dot per grid cell,<br/>waves on the chosen place and on hover;<br/>Surprise me draws from GET /api/places/random"]:::code
    E80r --- E86r["Desktop: the places page is the only screen<br/>(ELS-86): the play bar holds the whole player,<br/>a Theme filter (?theme=) narrows the menus;<br/>/lecteur and /lieux/:id lead back to /lieux"]:::code
    W --- E92r["Phone place search (ELS-92): filters<br/>the places already loaded, by place or<br/>country name, ignoring accents and capitals;<br/>no new API route"]:::code
    W --- E96r["Atlas design tokens (ELS-96): 12 colours<br/>and 2 self-hosted fonts (OFL) as CSS<br/>variables, for desktop and phone;<br/>2 px focus ring everywhere"]:::code
    W --- E90r["Titles on opening (ELS-90): a place or<br/>theme screen asks once for the title of each<br/>station that gives titles (yes) and has none,<br/>4 at a time; in place, order unchanged;<br/>desktop: in the Radio menu"]:::code
    W --- ATr["Atlas redesign (ELS-95, ADR-0026), decided:<br/>the map in the middle, one passport with<br/>5 views, a right column on a computer<br/>(coded by ELS-97, ELS-98, ELS-99; all 5 column<br/>views by ELS-100 to ELS-106), a bottom drawer on a<br/>phone (ELS-110); one player above both"]:::decide
    E86r --- E87r["Desktop, ELS-87: no Themes tab or page<br/>(/themes and /themes/:slug lead back to the<br/>places page with that theme chosen); a kept<br/>moment records the chosen theme"]:::code
    E87r --- E97r["Desktop Atlas shell (ELS-97): the map on<br/>the left, a passport column on the right with<br/>five views chosen by the address and a<br/>mini-player; no side menu, no play bar;<br/>one audio element for every view and width"]:::code
    E97r --- E98r["Clickable Atlas map (ELS-98): dotted land,<br/>click or Enter on a city plays one of its<br/>stations (read ahead on hover or focus);<br/>one Tab stop, then arrow keys; cities<br/>closer than 12 px grouped; stamped cities"]:::code
    E98r --- E99r["Search and themes above the map (ELS-99):<br/>an ARIA combobox finds a city or a station<br/>(same matching as the phone, stations of<br/>cities already read); theme chips filter<br/>the map; no more menus or Surprise me"]:::code
    E97r --- E106r["Atlas sign-in view (ELS-106): log in or<br/>create your passport in the column, two tabs<br/>that change the address; back to the view<br/>you came from; the radio keeps playing"]:::code
    E97r --- E100r["Atlas Listen view (ELS-100): a light card<br/>that stops after the player; « Ailleurs »<br/>(random station worldwide, replaces<br/>Surprends-moi); « Tamponner ce moment »"]:::code
    E97r --- E103r["Atlas Passport view (ELS-103): this<br/>week's stamps (last 7 days, one per city),<br/>every country, counters; a stamp picks<br/>its city on the map; no new API route"]:::code
    E103r --- E116r["This week's stamps under the Listen view<br/>(ELS-116): the same grid as the Passport<br/>view, shared; a stamp just kept shows at<br/>once; one city key, one moments read"]:::code
    E103r --- E104r["Atlas My moments view (ELS-104): round<br/>country stamps, title or « Titre non transmis »;<br/>a row replays its station within the click<br/>(map choice shared by map and column);<br/>bin with « Annuler » for 5 s, DELETE delayed"]:::code
    E97r --- E101r["Closed passport (ELS-101): on a computer,<br/>/ shows the map and the passport cover;<br/>one click plays a station in a city where<br/>it is evening (at most 5 boards read);<br/>then the Listen view"]:::code
    ATr --- E110r["Phone passport drawer (ELS-110, ADR-0030):<br/>collapsed, half height or full screen; the<br/>address sets the height, so the phone's back<br/>button goes back one height; every drag has<br/>a button; same 5 views as the column; no<br/>more tab bar; the radio keeps playing"]:::code
    E97r --- E105r["Atlas Account view (ELS-105): an identity<br/>page opened from the round button (pink<br/>ring); holder, issue date, stamp count,<br/>consent; logging out goes back to Listen,<br/>the radio keeps playing"]:::code
    subgraph API["API Express, in layers"]
        direction TB
        R["Routes + input validation<br/>+ session check when required"]:::code --> C["Controllers"]:::code --> S["Other business rules<br/>(planned)"]:::decide --> D["Data access<br/>(parameterized SQL)"]:::code
        C --> SB["Built services<br/>(accounts, places<br/>and moments)"]:::code --> D
        C --> M119["Short server memory (ELS-119):<br/>places (per theme) and themes<br/>kept 5 min, errors never kept,<br/>one read for simultaneous requests;<br/>Cache-Control: public, max-age=60"]:::code --> SB
        E70s["build-capitals.js, run by hand:<br/>Natural Earth + IANA zone.tab →<br/>capital of every country (ELS-70)"]:::code -. "writes the list read by" .-> I
        I["npm run stations:import<br/>(196 places)"]:::code --> SI["Station import service<br/>(HTTPS only, offline and<br/>duplicates dropped, place)"]:::code --> D
        C --> TS["Theme service: closed list,<br/>stations, neighbor of an<br/>empty theme (ELS-24)"]:::code --> D
        C --> P20r["Passport service: countries<br/>grouped in SQL (GROUP BY),<br/>moments of a country (ELS-20)"]:::code --> D
        SI -- "themes from<br/>station tags" --> D
        SI --> RC["Radio Browser client<br/>(DNS servers, timeout,<br/>3 countries at a time,<br/>waits when asked, ELS-70)"]:::code
        C --> T71a["Now-playing service: read<br/>while you listen, at most every 25 s,<br/>strict title classification (ELS-71)"]:::code --> D
        R --> RL["Per-visitor limit on now-playing:<br/>300 requests a minute per IP,<br/>429 beyond (ELS-90); the IP trusts<br/>only Render's relays, TRUST_PROXY_HOPS (ELS-93)"]:::code
        T71a --> T71b["ICY client<br/>(HTTPS, 5 s, 64 KB max)"]:::code
        I -- "after the import" --> T89r["Title check service (ELS-89):<br/>each station read once every<br/>30 days, 10 at a time;<br/>gives titles: yes / no"]:::code --> D
        T89r --> T71b
        O29a["API docs (ELS-29): openapi.yaml,<br/>read-only Swagger UI at /api/docs/,<br/>checked against the routes by tests"]:::code
        R -- "serves the docs" --> O29a
    end
    DB[("PostgreSQL on Supabase<br/>9 tables + sessions;<br/>places with an optional<br/>position (ELS-80); stations<br/>that give titles (ELS-89)")]:::code
    RS["Station streams<br/>(audio + ICY metadata)"]:::externe
    RB["Radio Browser<br/>directory"]:::externe

    W -- "HTTPS · JSON" --> R
    D -- "SQL" --> DB
    W -- "live audio" --> RS
    W --- L25a["Player (ELS-25): one audio element,<br/>stream read directly, next station<br/>from the entry list, outage detection,<br/>lock-screen controls, keep a moment<br/>even without an account"]:::code
    T71b -- "reads now-playing titles" --> RS
    RC -- "copies stations<br/>(nightly sync later)" --> RB
    E28a["End-to-end tests (ELS-28): Playwright<br/>drives Chromium on a phone screen<br/>and a desktop screen, API on a<br/>throwaway schema, security tests,<br/>HTML report published by CI;<br/>ports set by E2E_API_PORT and<br/>E2E_WEB_PORT; in CI, its own<br/>PostgreSQL, not Supabase (ELS-117)"]:::code
    E28a -. "drives, like a listener" .-> W
    E30a["Online check (ELS-30): npm run<br/>verifier:en-ligne, read-only, run by hand<br/>after each deploy: API, data, docs,<br/>headers from render.yaml, deep links,<br/>cache of /assets/ and pages (ELS-119)"]:::code
    E30a -. "reads the live version" .-> W

    classDef code fill:#d3f9d8,stroke:#2b8a3e,color:#000
    classDef decide fill:#d0ebff,stroke:#1c7ed6,color:#000
    classDef externe fill:#ffffff,stroke:#333333,stroke-dasharray:4 3,color:#000
```

Green blocks are built, blue ones are decided but not built yet. Built so far:

- **Layers** in place, with `GET /api/health`.
- **Database**: 9 application tables plus sessions, in five SQL migrations; the fourth adds each place's optional position (latitude, longitude), which places its dot on the map (ELS-80, ELS-70); the fifth records whether each station's stream gives its titles (ELS-89).
- **Accounts**: sign-up, log-in and log-out, with Argon2id password hashes and server-side sessions in an HttpOnly cookie.
- **Station import** from Radio Browser, which keeps only HTTPS streams, for 196 places: six hand-picked ones and the capital of every country (ELS-70). Three countries are fetched at a time, the client waits when the directory asks it to (`Retry-After`), and the report starts with a summary: countries requested, places with at least one station, stations kept. After the import, the same command reads each station's stream once to learn whether it gives its titles (yes, no, not tested yet), with the strict classification below, 10 streams at a time, and checks it again after 30 days; the report counts those stations, in total and for the six hand-picked places (ELS-89, [ADR-0022](docs/adr/0022-test-des-titres-a-l-import.md), in French; an exception to the feature freeze, preparing titles shown as soon as a place opens). The first run takes about 20 minutes; `--sans-test-des-titres` skips the check.
- **Moments API**: keep, list and delete your own moments; the title is kept only if read less than 5 minutes ago, and the local time is computed from the place's time zone.
- **Interface base**: navigation, a mobile-first layout with a desktop version from 1024 px (since ELS-97: the map on the left and a passport column on the right), the sign-up screen with its unticked consent box, the log-in and account screens.
- **Places and live board**, public: each place's local time, sorted by country name in French; the live board shows a station's title only if it was read less than 5 minutes ago, otherwise "title unavailable". As soon as a place or a theme opens, the screen asks once for the now-playing title of each station that gives its titles and has no fresh one, through the player's route, 4 at a time; each title appears in place, without reloading and without reordering; on a computer it is written next to the station name in the station menu (ELS-90, [ADR-0023](docs/adr/0023-titres-en-cours-des-l-ouverture-d-un-ecran.md), in French; an exception to the feature freeze). The now-playing route is limited to 300 requests a minute per visitor (429 beyond). On a computer, the places page was, until ELS-98 (the clickable Atlas map, below), the world map with one dot per grid cell that has places (dots never overlap; the chosen place and the hovered dot send out animated waves, without an antenna mast since ELS-83), a place menu (the keyboard path: map dots are out of the tab order), a station menu, "Listen" and "Surprise me", which plays a draw from `GET /api/places/random` (ELS-80, ELS-70, [ADR-0019](docs/adr/0019-capitale-de-chaque-pays-carte-dense-et-tirage-par-l-api.md), in French).
- **One screen on a computer** (ELS-86, [ADR-0021](docs/adr/0021-page-lieux-ecran-unique-sur-ordinateur.md), in French; an exception to the feature freeze): you pick a theme, a place and a station, listen and keep a moment without leaving the places page. The play bar at the bottom holds the whole player (flag, station, place and local time, fresh title or "title unavailable", play/pause, next station, state, "Keep this moment", stream problems); what does not fit opens as a bubble above it. A "Theme" menu narrows the place and station menus and "Surprise me" through an optional `?theme=` parameter on the three places routes; the map keeps all its dots. The player and live-board addresses lead back to the places page. On a computer there is no Themes tab or page either: the theme addresses lead back to the places page with that theme chosen, and a moment kept with a theme chosen records that theme (ELS-87). The phone does not change.
- **Atlas shell on a computer** (ELS-97, first step of the Atlas redesign, ELS-95, [ADR-0026](docs/adr/0026-refonte-atlas-la-carte-au-centre-et-un-seul-passeport.md), in French): the map stays on the left, full height, and a dark ink passport column sits on the right (320 to 420 px). The column shows one of five views at a time, chosen by the address: Listen (`/` and `/lieux`, the whole player that the bottom play bar used to hold), Passport, My moments, Account, or Log-in when signed out. Changing view updates the address without reloading or stopping the sound, and the browser's back button returns to the previous view. Outside the Listen view, a mini-player at the bottom of the column shows play/pause, the city, its local time and the station. The side menu and the play bar are gone; the column header says "Passeport" (the API knows no first name) with a round button showing the e-mail's initial, or a silhouette when signed out. The phone does not change until its drawer (ELS-110).
- **Clickable Atlas map on a computer** (ELS-98, [ADR-0027](docs/adr/0027-carte-atlas-cliquable-projection-regroupement-et-son-dans-le-clic.md), in French): the map fills the free height, on paper with dotted land (a colourless SVG used as a CSS mask over the `--pointille-carte` token). Each city is a white circle; clicking it, or pressing Enter on it, selects it, plays its first station and opens the Listen view. The sound must start inside the click (Safari), so a city's stations are read ahead as soon as the mouse hovers it or the keyboard reaches it; if they have not arrived yet, the city is selected, the label says "Choisis-la encore pour écouter" (ELS-99 wording, the same for mouse, keyboard and search) and the next click plays. The map is a single Tab stop; arrow keys, Home, End and letters move between cities. Cities closer than 12 px on screen form a group with a counter, which opens a short list of buttons (Escape closes it). For a signed-in member, cities where a moment was kept get a dashed magenta circle, updated as soon as a moment is kept. Same projection as before, same API.
- **Search and themes above the map on a computer** (ELS-99, in French in the app): one row above the map holds "Elsewhere", a rounded search field ("Aller à une ville ou une radio") and theme chips. The search is an ARIA combobox (arrow keys, Enter, Escape) that reuses the phone's matching (`match-place.js`): from 2 letters, up to 5 cities (by name or country), then up to 5 stations. No new API route: stations come from the boards the map already read (hovered or chosen cities, and the first 3 cities found while typing), so a station is found by its name only once its city has been read. Choosing a city works exactly like clicking it on the map; choosing a station plays it within the click or Enter, with no network call before `play()`. A theme chip keeps only that theme's cities on the map and in the search, stays active from one city to the next, and is saved with a kept moment. The three menus and "Surprends-moi" are gone ("Ailleurs" replaces it).
- **Atlas Listen view** (ELS-100, in French in the app): a light card at the top of the column, which stops after the player: the city in large type, a magenta "En direct" badge, the country and its local time (updated every minute), the station and its title or "Titre non transmis par la radio" (never a made-up title), a round play/pause button, "Radio suivante" and "Ailleurs" (a random station anywhere in the world, prefetched so the sound starts within the click; it replaces "Surprends-moi"), and "Tamponner ce moment" (the same "keep this moment" action and API calls, with or without an account), which then reads "Moment tamponné".
- **Atlas Passport view** (ELS-103, in French in the app): on a computer, `/passeport` shows "Cette semaine, N villes" and a 3-column grid of stamps, one per city where a moment was kept in the last 7 days (city name, local date and time, pixel flag). Each stamp's shape, line, colour and tilt come from a stable hash of the city, so it never changes between visits. Below: every country of the passport, then "N pays traversés" and "N moments gardés". Clicking a stamp picks that city on the map, without starting the sound. Signed out, the only stamp is the pending moment, then "Crée ton passeport pour les garder". The phone keeps its current screen until its drawer.
- **This week's stamps under the Listen view** (ELS-116, in French in the app): below the light player card, on the ink column, the same "Cette semaine, N villes" grid as the Passport view (one shared component), with a "Tout le passeport" link. Clicking a stamp picks its city on the map without starting or cutting any sound; a moment just stamped shows at once, before the moments are read again. Without an account: the pending moment if there is one, then "Crée ton passeport pour les garder". The map and the grid share one city key and one read of the moments.
- **Atlas Account view** (ELS-105, in French in the app): the round button at the top of the column opens the Account view and gets a pink ring. It looks like a passport's identity page: "Mon compte", the holder's e-mail (long addresses wrap instead of overflowing), the issue date (sign-up date), the number of stamps (kept moments, read from `GET /api/moments`; "Non disponible" if that call fails, never a made-up number) and the consent date. "Retour au passeport" leads to `/passeport`. After "Se déconnecter", the column goes back to the Listen view, the round button shows the silhouette again and the radio keeps playing. "Supprimer mes données" waits for ELS-40. The phone's account screen does not change.
- **Atlas My moments view** (ELS-104, in French in the app): on a computer, `/moments` lists every kept moment in the passport column, newest first: a round stamp with the country code (same colour, line and tilt as that city's stamps everywhere), the station, "city, date, local time" and the title as kept, or "Titre non transmis" in italics (never an invented title). Only the list scrolls; the mini-player never covers the last row. Clicking a row picks its city on the map and replays that very station within the click (Safari's rule: no `play()` after a wait), using the map's station cache, now shared by the map and the column; if the city's stations were not read yet, the next click plays. The bin hides the row at once and shows "Moment supprimé" with "Annuler" for 5 seconds; only then is `DELETE /api/moments/:id` sent (no restore route). A pending deletion is sent at once if another one starts, if the view closes, or, with `fetch` keepalive, if the tab closes. The map's stamped cities and the Listen view's stamps follow, without reading the moments again. The phone keeps its current screen until its drawer.
- **Atlas sign-in view** (ELS-106, in French in the app): on a computer there is no separate log-in page any more. `/connexion`, `/inscription` (and `/compte` without an account) open a view of the passport column, "Fais tamponner ton passeport", with two tabs, "Se connecter" and "Créer mon passeport", which are plain links (each tab has its own address, so the browser's back button works). Same e-mail and password, same rules and error messages as before (the forms are shared with the phone screens, which do not change). The consent box has a short label and a "Ce qu'on garde" button that unfolds the full consent text, always linked to the box for screen readers. After success, you go back to the view you came from (the Listen view by default), and the pending moment is kept; the radio never stops.
- **Closed passport on a computer** (ELS-101, in French in the app): opening Elsewhere at `/` on a computer shows the map at once, with a suggested city selected, and the passport column shows its cover: an emblem, "ELSEWHERE", "Écoute ce qui passe ailleurs, maintenant. Sans compte.", a button "Écouter Séoul, 18 h 24" and "ou touche une ville sur la carte". The suggested city is one where it is between 6 pm and 10:59 pm with a station that gives its titles (at most 5 live boards read one by one through the map's shared cache; otherwise any city with a station). The first click, on the button or on a city of the map, plays a station within the click and opens the Listen view. Direct addresses never show the cover; the phone keeps its antenna entry screen until ELS-114. No API change.
- **Entry by theme**: the closed list of 11 themes, filled from each station's Radio Browser tags at import, the themes and theme screens, and an honest message with a neighbor theme when a theme is empty.
- **Player**: one audio element shared by every screen, which reads the station's HTTPS stream directly, never through the API, starts only after a tap or a click, moves to the next station of the place or theme you came from, explains a broken stream and offers the next station, shows the station on the phone's lock screen, and polls the now-playing title every 30 seconds while playing.
- **Keep a moment, even without an account**: the moment waits in the browser tab while you sign up, then is saved without retyping anything.
- **Private passport**: a member's moments grouped by country with one SQL `GROUP BY`, the moments of one country, all moments, and deleting a moment after confirmation.
- **Server unreachable on load** (ELS-69): if the API does not answer when the site opens (often the free API waking up), the account and private screens say so with a "Try again" button, instead of sending a member to the log-in screen.
- **Speed for the first visitor** (ELS-119, [ADR-0029](docs/adr/0029-memoire-courte-du-serveur-et-cache-du-navigateur.md), in French): the API keeps the list of places (per theme) and the list of themes in memory for 5 minutes (live boards, titles and anything tied to a member are never kept), and opens its database connection as soon as it starts. The browser keeps the fingerprinted files of `/assets/` for a year, while the page itself is always checked again. If the places take more than 3 seconds, the map (computer) or the list (phone) says "Le serveur se réveille, ça peut prendre jusqu'à une minute…", announced to screen readers.

The data model (conceptual and logical models, data dictionary) is in [`docs/donnees.md`](docs/donnees.md) (in French). Four views (business, functional, application, infrastructure), the status of each block (built, decided, still open) and the request walkthroughs are in [`docs/architecture.md`](docs/architecture.md) (in French). It is updated in every pull request that changes the architecture.

Every API route is described in an OpenAPI 3.1 document written by hand, [`api/openapi.yaml`](api/openapi.yaml), readable on a Swagger UI page served by the API itself: <http://localhost:5173/api/docs/> locally, <https://elsewhere-web-ifej.onrender.com/api/docs/> in preproduction (raw document at `/api/openapi.json`). Tests fail if a route is added without being documented, or the other way round (ELS-29, [ADR-0014](docs/adr/0014-documentation-openapi-ecrite-a-la-main-et-verifiee-par-les-tests.md), in French).

The now-playing title is built in the API (ELS-71): while someone listens to a station, the player asks `GET /api/stations/:id/now-playing` every 30 seconds; the API reads the station's stream metadata (ICY) at most once every 25 seconds, never more than 10 streams at a time, and keeps a title only if a strict classification accepts it as "Artist – Title". In doubt, no title: a missed title is better than a false one.

## How the work is run

- One Linear ticket, one short-lived branch, one pull request; `main` is protected
- Conventions for naming, commits, pull requests and the Definition of Done in [`CONTRIBUTING.md`](CONTRIBUTING.md)
- Instructions for AI coding agents in [`CLAUDE.md`](CLAUDE.md), with project skills in [`.claude/skills/`](.claude/skills/): explaining validated code in Notion, closing a work session
- Code names in English, code comments in French

## Repository layout

| Folder | Content |
| --- | --- |
| `api/` | Express API, with its tests and linter |
| `web/` | React interface, built with Vite |
| `e2e/` | End-to-end and security tests: Playwright drives a real browser through the interface, the API and a throwaway database schema |
| `prototype/` | Static graphic prototype (HTML, CSS, JavaScript) |
| `docs/` | Tests, decisions, mockups and the [work environment](docs/els-11-environnement.md) |
| `scripts/` | Rerunnable test scripts |

## Try it

```bash
git clone https://github.com/gvlaurent/elsewhere.git
cd elsewhere

# Open the graphic prototype in your browser
open prototype/index.html    # on Linux: xdg-open prototype/index.html

# Rerun the stream metadata test (Node.js 18 or later)
node scripts/test-icy-metadata.js
```

Run the application (Node.js 24 or later), in two terminals:

```bash
# API on http://localhost:3000
cd api && cp .env.example .env && npm install && npm run dev

# Interface on http://localhost:5173
cd web && npm install && npm run dev
```

API documentation: <http://localhost:5173/api/docs/> (or <http://localhost:3000/api/docs/> straight from the API).

Run the end-to-end tests (they need `api/.env` with `DATABASE_URL`; without it they are skipped). Playwright starts the API on a throwaway database schema and the built interface by itself, on ports 3100 and 4173 (set `E2E_API_PORT` and `E2E_WEB_PORT` to run two series at once, see [`e2e/README.md`](e2e/README.md)):

```bash
cd api && npm install && cd ../web && npm install && cd ../e2e && npm install
npx playwright install chromium   # once: the test browser
npm test                          # then npm run report to open the HTML report
```

The test plan, in French, is in [`docs/plan-de-tests.md`](docs/plan-de-tests.md).

How a change goes live on Render, how to check the live version (`cd e2e && npm run verifier:en-ligne`) and how to roll back: [`docs/mise-en-production.md`](docs/mise-en-production.md) (in French). What the MVP delivers and what is postponed, as of the feature freeze of 29 November 2026: [`docs/bilan-mvp.md`](docs/bilan-mvp.md) (in French).

## Data sources

- **Capitals** (list, names, positions): [Natural Earth](https://www.naturalearthdata.com/), "populated places" 1:10m, version 5.1.2, public domain. Also the source of the pixel world map.
- **Time zones of the capitals**: `zone.tab` from the [IANA time zone database](https://www.iana.org/time-zones) (tzdata 2026f), public domain.
- **Positions of the six hand-picked places**: [GeoNames](https://www.geonames.org/), licensed under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Country names in French**: the CLDR data shipped with Node.js (`Intl.DisplayNames`).
- **Stations**: the [Radio Browser](https://www.radio-browser.info/) community directory.
- **Pixel flags**: six are hand-drawn for Elsewhere; all the others are made from [flag-icons](https://github.com/lipis/flag-icons) 7.6.0, Copyright (c) 2013 Panayiotis Lipiridis, under the [MIT License](https://opensource.org/license/mit) (full text in [`web/public/flags/LICENSE`](web/public/flags/LICENSE)). How they are made: [ADR-0020](docs/adr/0020-drapeaux-en-pixels-de-tous-les-pays-tires-de-flag-icons.md) (in French).
- **Fonts**: [Big Shoulders Display](https://github.com/xotypeco/big_shoulders) (Copyright 2019 The Big Shoulders Project Authors) and [Libre Franklin](https://github.com/googlefonts/Libre-Franklin) (Copyright 2020 The Libre Franklin Project Authors), under the [SIL Open Font License 1.1](https://openfontlicense.org), served by Elsewhere itself (full texts in [`web/src/assets/fonts/`](web/src/assets/fonts/)).

How the capitals are chosen (one per country, the source's own rule) is in [ADR-0019](docs/adr/0019-capitale-de-chaque-pays-carte-dense-et-tirage-par-l-api.md) and [`docs/donnees.md`](docs/donnees.md) (in French).

## Author

Gabriel Laurent, ex-CPO turned product builder. [LinkedIn](https://www.linkedin.com/in/gabriel-laurent/) · [GitHub](https://github.com/gvlaurent)

Licensed under the terms in [`LICENSE`](LICENSE).
