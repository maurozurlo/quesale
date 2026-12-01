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
| `client/.env.local` | `client/.env.example` | `NEXT_PUBLIC_STRAPI_URL`, where the client finds Strapi |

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

## Notes

- **Windows:** the Strapi scripts go through `server/scripts/strapi.js`. It uppercases a lowercase drive letter (`e:\` → `E:\`), which otherwise breaks Strapi's Vite admin build in VS Code terminals.
- **Auth is not implemented yet.** The login modal and signup form are UI only. Signup logs to the console, and avatar uploads go to Strapi's public upload endpoint.
- **Strapi Public role:** it can list users (`user.find`) and upload files. Lock these down before deploying anywhere.
