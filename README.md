# Que sale?

Cultural events in Buenos Aires. One repo, two apps:

```
client/   Next.js 16 (App Router) + Bulma/SCSS, the website
server/   Strapi 5 (SQLite), the content API and admin panel
legacy/   the old Astro site, kept for reference only (not installed or run)
```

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
npm run test:server    # Jest + supertest, ~15 s
```

- **`client/`: Vitest unit tests next to the code** (`*.test.ts`). They cover validators, Buenos Aires date formatting, markdown sanitizing, the Strapi query helpers and media URLs, the server-side Strapi client, and the save-profile server action. `fetch` and Clerk are mocked. Use `npm --prefix client run test:watch` while working.
- **`server/tests/`: API tests that boot the real Strapi app.** They use a throwaway SQLite file in the system temp folder (`config/env/test/database.js`), never `.tmp/data.db`; the helper refuses to run against anything else. They cover the profile endpoints (creating, linking and validating profiles, token-only access) and the Public role lockdown, and check that emails are never exposed.
- **Neither suite needs Strapi or Next running, or any real keys.**

## Auth

Login is handled by [Clerk](https://dashboard.clerk.com): email, Google, Facebook, password resets and verification emails. Strapi keeps each user's public profile (username, avatar, categories, links), linked to the Clerk user by a private `clerkId`.

- **Sign-in:** the "Ingresar" button opens Clerk's modal. Full pages live at `/ingresar` and `/registro`.
- **First sign-in:** the Next server creates the Strapi profile. An existing Strapi user with the same verified email is linked instead of duplicated.
- **Editing:** `/perfil` edits your own profile. Saves go through a Next server action to Strapi's `PUT /api/profile`, which re-validates everything.
- **Avatars:** uploads go browser → `/api/avatar` (Next, requires sign-in) → Strapi's upload.
- **The Strapi API token** (`STRAPI_API_TOKEN`) only exists on the Next server and can only sync/update profiles and upload files.
- **Public role lockdown:** on every boot, Strapi removes Strapi's own auth endpoints and anonymous uploads from the Public role (`server/src/index.js`). Emails are private fields.
- **Before going live:** Clerk development keys use Clerk's shared Google/Facebook credentials. Production needs your own OAuth apps; Clerk's dashboard walks you through it.

## Notes

- **Windows:** the Strapi scripts go through `server/scripts/strapi.js`. It uppercases a lowercase drive letter (`e:\` → `E:\`), which otherwise breaks Strapi's Vite admin build in VS Code terminals.
- **Strapi Public role:** it can still list users (`user.find`) because event pages show organizers and participants. Emails and `clerkId` are private and never returned.
