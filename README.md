<div align="center">

<img src="client/public/icons/icon-192.png" width="96" alt="" />

# Starterr

**A small self-hosted app, already wired, waiting for its subject.**

A template repository: one container, a typed server with SQLite, a React interface in two languages, sign-in, tests and an installable app, so that a new project starts at its first real feature.

[![CI](https://github.com/nathan71370/starterr/actions/workflows/ci.yml/badge.svg)](https://github.com/nathan71370/starterr/actions/workflows/ci.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-black)](LICENSE)

<a href="https://buymeacoffee.com/AzRoDoRzA"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="40"></a>

</div>

![The sample list that comes with the template: four items to do, with a side menu and the language and theme buttons](docs/screenshots/todo-light.png)

## What it does

- **One container**: a [Hono](https://hono.dev/) server that serves both the API and the built interface, with a multi-stage `Dockerfile`, a health check and a non-root user.
- **SQLite with nothing to install**: Node's own `node:sqlite`, one file in a volume, tables created at start.
- **React interface**: Vite, TypeScript, and the [Inkrr](https://github.com/nathan71370/inkrr) design system: black and white, light and dark, a side menu that becomes a tab bar on phones.
- **French and English** from the first screen, with a button to switch. Each file carries its own texts in both languages, and the types refuse a missing translation.
- **Sign-in**: OpenID Connect with any provider, or `AUTH_MODE=none` for local work. Each person only changes what they added.
- **Installable (PWA)**: manifest, icons, a careful service worker and an offline page.
- **Tests**: the server is tested through its real routes with `node:test`, on an in-memory database and a clock you can move.
- **Kept up to date**: Dependabot (grouped, weekly) and a CI workflow that type-checks, tests and builds the image.
- **A sample to replace**: a shared list (add, change, tick, delete) that goes through every layer, from the table to the screen.

| Dark theme | On a phone |
| --- | --- |
| ![The page of done items in the dark theme](docs/screenshots/done-dark.png) | <img src="docs/screenshots/todo-phone.png" width="320" alt="The sample list on a phone, with the tab bar at the bottom" /> |

## Start an app from it

Starterr is not installed: you copy it. On GitHub, press **Use this template**, or from a terminal:

```bash
gh repo create my-app --template nathan71370/starterr --private --clone
cd my-app
npm run init -- my-app "What the app does, in one sentence."
npm install
npm run dev
```

`npm run init` renames the app everywhere (package names, page title, manifest, storage keys, database file, Compose service and its variables), sets its description, writes a README for your app, then deletes itself. Two options pick the development ports when the defaults are taken: `--client-port 5221 --api-port 3041`.

Then replace the sample list with your subject:

| What | Where |
| --- | --- |
| Tables | `server/src/db.ts` |
| Routes and their rules | `server/src/app.ts` (tests in `server/src/app.test.ts`) |
| Sample data (`SEED_DEMO=1`) | `server/src/demo.ts` |
| Types shared with the screens | `client/src/api.ts` |
| Pages and the menu | `client/src/App.tsx`, `client/src/Pages.tsx` |
| The form in the side sheet | `client/src/ItemSheet.tsx` |
| The app's own styles | `client/src/index.css` |
| Icon | `client/public/icons/icon.svg` (render the four PNG files next to it) |

Three habits the template follows, worth keeping:

- Every change answers with the whole state (`/api/state`), so the screens never patch their own copy.
- One coloured element per app (here the yellow sticker with what is left to do). Everything else is ink.
- No native date field or drop-down list: Inkrr's `DateField` and `Select` follow the app's language and theme.

## Run it

To look at the template itself:

```bash
docker build -t starterr .
docker run -p 3000:3000 -v starterr-data:/data -e AUTH_MODE=none -e ALLOW_NO_AUTH=1 -e SEED_DEMO=1 starterr
```

`AUTH_MODE=none` leaves the app open to anyone who can reach it, as one single person: it is only good for trying it. With several people, use sign-in: [`compose.yaml`](compose.yaml) is an example behind Traefik with OpenID Connect.

## Configuration

Everything is set with environment variables.

| Variable | Default | What it does |
| --- | --- | --- |
| `AUTH_MODE` | `oidc` if `OIDC_ISSUER` is set, else `none` | `oidc` or `none`. In production, `none` also needs `ALLOW_NO_AUTH=1`. |
| `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`, `APP_URL` | | Sign-in with any OpenID Connect provider (code + PKCE). Redirect URI `<APP_URL>/auth/callback`, post-logout URI `<APP_URL>/`. |
| `HOME_URL` | | Address of a start page listing your apps: a home button in the header leads there. No button without it. |
| `SEED_DEMO` | | `1` with `AUTH_MODE=none`: sample data on an empty database. |
| `DATA_DIR` | `/data` in the image | The database (`starterr.db`). |
| `PORT` | `3000` | |

## Development

Node 26.

```bash
npm install
npm run dev        # client on http://localhost:5220, API on 3040, no sign-in
npm test           # server tests (node:test)
npm run typecheck
npm run build
```

## Support

Starterr is free and stays that way. If it is useful to you, you can buy me a coffee.

<a href="https://buymeacoffee.com/AzRoDoRzA"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="48"></a>

## License

[MIT](LICENSE), nathan71370 and Starterr contributors.
