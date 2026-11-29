# Elsewhere

Discover radio stations from all over the world, and keep track of what you listen to.

> **Status: in progress.** Built solo, end to end, by Gabriel Laurent. A first usable version is due on December 14, 2026; the complete version is my project for the French state qualification in application development (RNCP37873, level 6) in March 2027.

![Elsewhere on a phone: the pixel-art entry screen with its radio tower, the places with the pixel world map and each country's pixel flag, the player with its glowing play button, and the passport](docs/images/els-78-ecrans.png)

![Elsewhere on a computer: a side menu with the logo on the left, the live board of Lagos in two columns with the pixel world map and the stations, and the play bar at the bottom of the screen](docs/images/els-79-direct-ecoute-1280x800.png)

*The interface as built, on a phone (the entry screen, the places, the player and the passport) and on a computer (a place's live board while a station plays). It takes the pixel-art look of the first prototype, with each station's country shown as a pixel flag ([ADR-0015](docs/adr/0015-habillage-pixel-art-et-ecran-d-entree.md), in French). From 1024 px wide, the same tab bar becomes a side menu, screens go two-column and the mini-player becomes a play bar at the bottom ([ADR-0016](docs/adr/0016-version-ordinateur-navigation-unique-et-barre-de-lecture.md), in French). The 13 screens of the first version, the navigation map and the accessibility choices are described in [`docs/els-7-maquettes.md`](docs/els-7-maquettes.md) (in French).*

## What it will do

- Explore stations by country on a world map, or let the app pick one at random
- Search stations, save favorites and build personal lists
- Keep a history of the tracks you listened to, read from the stream's own metadata
- An admin role to manage the station catalog, behind the app's own API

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
    W --- E78r["Pixel-art look of the prototype<br/>(ELS-78): CSS variables, pixel world map<br/>from Natural Earth, pixel flags of<br/>each station's country, entry<br/>screen once per session"]:::code
    W --- R79r["Desktop layout (ELS-79): from 1024 px,<br/>the same tab bar becomes a side menu,<br/>the mini-player a full-width play bar,<br/>screens go two-column"]:::code
    subgraph API["API Express, in layers"]
        direction TB
        R["Routes + input validation<br/>+ session check when required"]:::code --> C["Controllers"]:::code --> S["Other business rules<br/>(planned)"]:::decide --> D["Data access<br/>(parameterized SQL)"]:::code
        C --> SB["Built services<br/>(accounts, places<br/>and moments)"]:::code --> D
        I["npm run stations:import"]:::code --> SI["Station import service<br/>(HTTPS only, offline and<br/>duplicates dropped, place)"]:::code --> D
        C --> TS["Theme service: closed list,<br/>stations, neighbor of an<br/>empty theme (ELS-24)"]:::code --> D
        C --> P20r["Passport service: countries<br/>grouped in SQL (GROUP BY),<br/>moments of a country (ELS-20)"]:::code --> D
        SI -- "themes from<br/>station tags" --> D
        SI --> RC["Radio Browser client<br/>(DNS servers, timeout)"]:::code
        C --> T71a["Now-playing service: read<br/>while you listen, at most every 25 s,<br/>strict title classification (ELS-71)"]:::code --> D
        T71a --> T71b["ICY client<br/>(HTTPS, 5 s, 64 KB max)"]:::code
        O29a["API docs (ELS-29): openapi.yaml,<br/>read-only Swagger UI at /api/docs/,<br/>checked against the routes by tests"]:::code
        R -- "serves the docs" --> O29a
    end
    DB[("PostgreSQL on Supabase<br/>9 tables + sessions")]:::code
    RS["Station streams<br/>(audio + ICY metadata)"]:::externe
    RB["Radio Browser<br/>directory"]:::externe

    W -- "HTTPS · JSON" --> R
    D -- "SQL" --> DB
    W -- "live audio" --> RS
    W --- L25a["Player (ELS-25): one audio element,<br/>stream read directly, next station<br/>from the entry list, outage detection,<br/>lock-screen controls, keep a moment<br/>even without an account"]:::code
    T71b -- "reads now-playing titles" --> RS
    RC -- "copies stations<br/>(nightly sync later)" --> RB
    E28a["End-to-end tests (ELS-28): Playwright<br/>drives Chromium on a phone screen,<br/>API on a throwaway schema, security<br/>tests, HTML report published by CI"]:::code
    E28a -. "drives, like a listener" .-> W

    classDef code fill:#d3f9d8,stroke:#2b8a3e,color:#000
    classDef decide fill:#d0ebff,stroke:#1c7ed6,color:#000
    classDef externe fill:#ffffff,stroke:#333333,stroke-dasharray:4 3,color:#000
```

Green blocks are built (the layers are in place with `GET /api/health`, the database schema with 9 application tables plus sessions, accounts: sign-up, log-in and log-out, with Argon2id password hashes and server-side sessions in an HttpOnly cookie, the station import from Radio Browser, which keeps only HTTPS streams, the moments API: keep, list and delete your own moments, with the title kept only if read less than 5 minutes ago and the local time computed from the place's time zone, and the interface's base: navigation, a mobile-first layout with a desktop version from 1024 px (side menu, two columns, play bar at the bottom), the sign-up screen with its unticked consent box, the log-in and account screens, the public places screen with each place's local time and the live board, which shows a station's title only if it was read less than 5 minutes ago, otherwise "title unavailable"; entry by theme: the closed list of 11 themes, filled from each station's Radio Browser tags at import, the themes and theme screens, and an honest message with a neighbor theme when a theme is empty; the player: one audio element shared by every screen, which reads the station's HTTPS stream directly, never through the API, starts only after a tap, moves to the next station of the place or theme you came from, explains a broken stream and offers the next station, shows the station on the phone's lock screen, polls the now-playing title every 30 seconds while playing, and keeps a moment, even without an account: the moment waits in the browser tab while you sign up, then is saved without retyping anything; the private passport: a member's moments grouped by country with one SQL `GROUP BY`, the moments of one country, all moments, and deleting a moment after confirmation), blue ones are decided but not built yet. The data model (conceptual and logical models, data dictionary) is in [`docs/donnees.md`](docs/donnees.md) (in French). Four views (business, functional, application, infrastructure), the status of each block (built, decided, still open) and the request walkthroughs are in [`docs/architecture.md`](docs/architecture.md) (in French). It is updated in every pull request that changes the architecture.

Every API route is described in an OpenAPI 3.1 document written by hand, [`api/openapi.yaml`](api/openapi.yaml), readable on a Swagger UI page served by the API itself: <http://localhost:5173/api/docs/> locally, <https://elsewhere-web-ifej.onrender.com/api/docs/> in preproduction (raw document at `/api/openapi.json`). Tests fail if a route is added without being documented, or the other way round (ELS-29, [ADR-0014](docs/adr/0014-documentation-openapi-ecrite-a-la-main-et-verifiee-par-les-tests.md), in French).

The now-playing title is built in the API (ELS-71): while someone listens to a station, the player asks `GET /api/stations/:id/now-playing` every 30 seconds; the API reads the station's stream metadata (ICY) at most once every 25 seconds, never more than 10 streams at a time, and keeps a title only if a strict classification accepts it as "Artist – Title". In doubt, no title: a missed title is better than a false one.

## How the work is run

- One Linear ticket, one short-lived branch, one pull request; `main` is protected
- Conventions for naming, commits, pull requests and the Definition of Done in [`CONTRIBUTING.md`](CONTRIBUTING.md)
- Instructions for AI coding agents in [`CLAUDE.md`](CLAUDE.md), with project skills in [`.claude/skills/`](.claude/skills/): implementing a user story, reviewing before a pull request, closing a work session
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

The application is being built ticket by ticket: for now, the API answers a health check, handles accounts and serves the places and their live board, lets a member keep, list and delete their moments, and the interface lets you browse places without an account, sign up, log in and log out. It also lists the themes and the stations of each theme, plays a station from a place or a theme, moves to the next one, and keeps a moment, with an account created on the way if needed, and shows a member's private passport: their moments grouped by country, newest first.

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

Run the end-to-end tests (they need `api/.env` with `DATABASE_URL`; without it they are skipped). Playwright starts the API on a throwaway database schema and the built interface by itself, on ports 3100 and 4173:

```bash
cd api && npm install && cd ../web && npm install && cd ../e2e && npm install
npx playwright install chromium   # once: the test browser
npm test                          # then npm run report to open the HTML report
```

The test plan, in French, is in [`docs/plan-de-tests.md`](docs/plan-de-tests.md).

## Author

Gabriel Laurent, ex-CPO turned product builder. [LinkedIn](https://www.linkedin.com/in/gabriel-laurent/) · [GitHub](https://github.com/gvlaurent)

Licensed under the terms in [`LICENSE`](LICENSE).
