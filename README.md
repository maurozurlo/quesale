# Que sale?

Cultural events in Buenos Aires. One repo, two apps:

```
client/   Next.js 16 (App Router) + Bulma/SCSS, the website
server/   Strapi 5 (SQLite), the content API and admin panel
```

The old Astro site lived in `legacy/` until everything was ported; it's in git history (and at github.com/maurozurlo/quesale-astro).

## Requirements

- Node 22–26 (`.nvmrc` pins 24)
- npm

## Setup

```sh
npm install
```

The root install also installs `server/` and `client/`. Each keeps its own `node_modules`; there are no workspaces, because Next 16 uses React 19 and the Strapi admin panel uses React 18.

Env files (both gitignored):

| File | Start from | Notes |
|---|---|---|
| `server/.env` | `server/.env.example` | Strapi secrets, port (default `5000`), SQLite path |
| `client/.env.local` | `client/.env.example` | Strapi URL, Strapi API token, Clerk keys |

Then create the API token the Next server uses to talk to Strapi. This writes `STRAPI_API_TOKEN` into `client/.env.local`; rerunning it rotates the token:

```sh
npm --prefix server run token:client
```

Rerun it whenever `server/scripts/client-token-permissions.js` changes (it did when attendance and location requests were added). The server tests build their tokens from the same list.

Events are put on the map when they're saved. For events saved before that (or while OpenStreetMap was unreachable), fill in coordinates and barrio once. Set `NOMINATIM_USER_AGENT` (and ideally `NOMINATIM_EMAIL`) in `server/.env` first:

```sh
npm --prefix server run geocode:events
```

The SQLite database (`server/.tmp/data.db`) and uploaded media (`server/public/uploads/`) are not in git. Back them up yourself.

## Run

```sh
npm run dev
```

This starts both apps with labeled output, and the client waits until Strapi is healthy.

- Website: http://localhost:3000
- Strapi admin: http://localhost:5000/admin
- Strapi API: http://localhost:5000/api/events

Other root scripts:

| Script | What it does |
|---|---|
| `npm run dev:server` / `npm run dev:client` | run one app alone |
| `npm run build` | build the Strapi admin panel and the Next app |
| `npm start` | run both production builds |
| `npm run lint` | lint the client |

The client renders data pages on request, so `next build` doesn't need Strapi running. New events show up without a rebuild.

## Tests

```sh
npm test               # both suites
npm run test:client    # Vitest, ~1 s
npm run test:server    # Jest + supertest, ~30 s
```

- **`client/`: Vitest unit tests next to the code** (`*.test.ts`). They cover validators, Buenos Aires dates (formatting and the event form's date-time input), distances and the saved location, markdown sanitizing, the Strapi query helpers (search, category filter, pagination) and media URLs, the home page's URL helpers, the server-side Strapi client, and the profile, event, attendance, location-request and "¿Por dónde andás?" server actions. `fetch`, cookies and Clerk are mocked. Use `npm --prefix client run test:watch` while working.
- **`server/tests/`: API tests that boot the real Strapi app.** They use a throwaway SQLite file in the system temp folder (`config/env/test/database.js`), never `.tmp/data.db`; the helper refuses to run against anything else. They cover the profile endpoints (creating, linking and validating profiles, token-only access), the organizer, attendance, location-request and geo endpoints, geocoding on save, hidden addresses staying out of the public event API (and reaching only the organizer and approved requesters), participants and requests surviving event edits and publishes, and the Public role lockdown, and check that emails are never exposed. Nominatim is stubbed (`tests/helpers/nominatim.js`); tests never reach the real one.
- **Neither suite needs Strapi or Next running, or any real keys.**

## Auth

Login is handled by [Clerk](https://dashboard.clerk.com): email, Google, Facebook, password resets and verification emails. Strapi keeps each user's public profile (username, avatar, categories, links), linked to the Clerk user by a private `clerkId`.

- **Sign-in:** the "Ingresar" button opens Clerk's modal. Full pages live at `/ingresar` and `/registro`.
- **First sign-in:** the Next server creates the Strapi profile. An existing Strapi user with the same verified email is linked instead of duplicated.
- **Editing:** `/perfil` edits your own profile, starting with "Yo… Voy a eventos / Organizo eventos / ¡Las dos cosas!" (`eventRole`). Saves go through a Next server action to Strapi's `PUT /api/profile`, which re-validates everything.
- **Images:** avatars and event posters go browser → `/api/images` (Next, requires sign-in) → Strapi's upload.
- **The Strapi API token** (`STRAPI_API_TOKEN`) only exists on the Next server. It can sync/update profiles, create and edit organizers' events, record attendance and location requests, look up places and upload files.
- **Public role lockdown:** on every boot, Strapi removes these from the Public role (`server/src/index.js`): Strapi's own auth endpoints, anonymous uploads, the token-only profile/organizer/attendance/geo endpoints, and location requests. Emails are private fields.

## Events

- **Organizers** ("Organizo eventos" or "¡Las dos cosas!") create events at `/eventos/nuevo` ("Crear evento" in the user menu) and edit their own at `/eventos/[slug]/editar`. The Next server action calls Strapi's token-only `/api/organizer/events`, which validates everything, checks who organizes the event, generates the slug and publishes. Slugs never change, so shared links keep working. Admins can still edit any event in the Strapi admin panel.
- **What the site lists:** the home page shows upcoming events (from today on, Buenos Aires time) that weren't canceled, soonest first, 24 per page (`?pagina=`). Canceled events keep their page, with a notice, and stay in profiles' history. User pages list the events someone organizes or goes to: upcoming first, then past ones.
- **Search and filters:** the navbar box searches upcoming events (`/?q=`) by title, description, barrio or category name, never by the private address. Category pills on the home page, cards and event pages filter by category (`/?categoria=Teatro`). Tabs, search, category and page combine in the URL (`client/lib/search-params.ts`).
- **"Voy":** signed-in users say they're going from the event page, then choose whether their name shows in the list (default: no; they can change it later). Names shown are in the event's `participants`; the rest are in `hidden_participants`, a private relation the public API never returns or filters on. Everyone counts: the public event API adds `goingCount` (organizer, `participants` and `hidden_participants`, each person once; `server/src/api/event/middlewares/public-attendance.js`), shown as "Van (N)". The organizer always counts as going and heads the list. Up to 10 names show inline, the rest in a "Ver más" dialog. People going without showing their name aren't listed on their public profile either.
- **How attendance is saved:** the Next server action calls Strapi's token-only `/api/attendance/events/:documentId`, which closes once the event has started or was canceled. It writes to both the draft and the published row (`server/src/api/attendance/services/attendance.js`), so organizer edits and admin publishes keep it, and unpublished admin edits stay unpublished.
- **Location requests:** on `hidden_location` events, signed-in users can "Pedir la dirección". The organizer approves or rejects each request from the event page (and can change their mind later); approved users and the organizer see the exact address, Maps link and distance there. Requests are `location-request` entries (pending/approved/rejected) reached only through `/api/attendance` and `/api/organizer`; someone who was turned down can't ask again.
- **Hidden addresses:** `location`, `latitude` and `longitude` are private Strapi fields, so the public API can't return, filter or sort on them. A middleware on the public event routes (`server/src/api/event/middlewares/public-location.js`) adds them back: the address and exact coordinates for regular events, and for `hidden_location` events only coordinates rounded to about 1 km. The barrio (`area`) is always public. It also serves only published events, even with `?status=draft`. The exact address of a hidden event only leaves Strapi through the token-only attendance endpoint, for its organizer and approved requesters.
- **Map and distance:** when an event's address is saved (from the site or the admin panel), Strapi looks up its coordinates and barrio with [Nominatim](https://nominatim.org) (OpenStreetMap), at most one request per second, cached (`server/src/utils/geocoder.js`). A failed lookup never blocks saving; the organizer sees a warning on the event page. Coordinates or a barrio typed by hand in the admin panel are kept.
- **"Cerca tuyo":** visitors share their device location or type a barrio. Coordinates are rounded to about 100 m and kept only in a cookie on their browser (`qs-ubicacion`), never in Strapi. The home page's "Cerca tuyo" tab and `/welcome` sort by straight-line distance, and cards show how far each event is. Strapi can't sort by distance, so "Cerca tuyo" pages through the nearest of the next 100 matching events. Visitors can cap the distance there at 1, 3, 5 or 10 km (`?radio=`), filtered over that same pool of 100; hidden addresses are measured from their rounded coordinates, so for those the cap is a ballpark (about ±1 km).
- **Before going live:** Clerk development keys use Clerk's shared Google/Facebook credentials. Production needs your own OAuth apps; Clerk's dashboard walks you through it.

## Notes

- **Windows:** the Strapi scripts go through `server/scripts/strapi.js`. It uppercases a lowercase drive letter (`e:\` → `E:\`), which otherwise breaks Strapi's Vite admin build in VS Code terminals.
- **Strapi Public role:** it can still list users (`user.find`) because event pages show organizers and participants. Emails and `clerkId` are private and never returned.
- **Nominatim's public instance** is meant for light use. If traffic grows, point `NOMINATIM_URL` at a paid or self-hosted instance.
