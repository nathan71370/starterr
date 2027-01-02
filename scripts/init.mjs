#!/usr/bin/env node
// Turns a fresh copy of the template into your app: renames it everywhere, sets its description and its
// development ports, writes a new README, then deletes itself.
//
//   npm run init -- <name> ["What the app does, in one sentence."] [--client-port 5221] [--api-port 3041]
import { readFileSync, writeFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATE = 'starterr';
const TEMPLATE_DESCRIPTION = 'A starting point for a small self-hosted app: replace this sentence with what yours does.';
const PORTS = { client: '5220', api: '3040' };

const stop = (message) => {
  console.error(message);
  process.exit(1);
};

const args = process.argv.slice(2);
const flags = {};
const words = [];
for (let i = 0; i < args.length; i += 1) {
  if (args[i].startsWith('--')) flags[args[i].slice(2)] = args[(i += 1)];
  else words.push(args[i]);
}
const [name, description] = words;
const usage = 'Usage: npm run init -- <name> ["One sentence about the app."] [--client-port N] [--api-port N]';
if (!name) stop(usage);
if (!/^[a-z][a-z0-9-]{1,39}$/.test(name)) stop(`"${name}" cannot be a name: lower-case letters, digits and dashes, starting with a letter.`);
if (name === TEMPLATE) stop('Pick a name of your own.');
for (const key of Object.keys(flags)) if (key !== 'client-port' && key !== 'api-port') stop(`Unknown option --${key}.\n${usage}`);
const port = (key, fallback) => {
  const value = flags[key] ?? fallback;
  if (!/^\d{4,5}$/.test(value) || Number(value) > 65535) stop(`--${key} must be a port number.`);
  return value;
};
const clientPort = port('client-port', PORTS.client);
const apiPort = port('api-port', PORTS.api);
if (clientPort === apiPort) stop('The client and the API need two different ports.');

if (JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).name !== TEMPLATE) stop('This copy has already been renamed.');

/** "my-app" → "My App" for people, "MY_APP" for environment variables, "my-app" for everything technical. */
const title = name.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
const upper = name.replaceAll('-', '_').toUpperCase();
const sentence = (description?.trim() || `${title}: say here what it does.`).replace(/\s+/g, ' ');

const SKIP = new Set(['.git', 'node_modules', 'dist', 'data', 'docs']);
const BINARY = /\.(png|ico|jpe?g|webp|woff2?)$/;
function* files(dir) {
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry)) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (!BINARY.test(entry)) yield path;
  }
}

let changed = 0;
for (const path of files(root)) {
  const rel = relative(root, path);
  if (rel === 'README.md' || rel === join('scripts', 'init.mjs')) continue;
  const before = readFileSync(path, 'utf8');
  let after = before
    .replaceAll(JSON.stringify(TEMPLATE_DESCRIPTION).slice(1, -1), JSON.stringify(sentence).slice(1, -1))
    .replaceAll('STARTERR', upper)
    .replaceAll('Starterr', title)
    .replaceAll(TEMPLATE, name);
  if (rel !== 'package-lock.json') after = after.replaceAll(PORTS.client, clientPort).replaceAll(PORTS.api, apiPort);
  if (after !== before) {
    writeFileSync(path, after);
    changed += 1;
  }
}

// The template's own pieces go: this script, its npm entry, its screenshots.
const pkgPath = join(root, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
delete pkg.scripts.init;
pkg.version = '0.1.0';
writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
rmSync(join(root, 'docs'), { recursive: true, force: true });
rmSync(join(root, 'scripts', 'init.mjs'));
if (readdirSync(join(root, 'scripts')).length === 0) rmSync(join(root, 'scripts'), { recursive: true });

writeFileSync(
  join(root, 'README.md'),
  `# ${title}

${sentence}

One container: a [Hono](https://hono.dev/) server with \`node:sqlite\`, serving a Vite + React interface.
French and English, light and dark, installable as an app (PWA).

## Run it

\`\`\`sh
docker build -t ${name} .
docker run -p 3000:3000 -v ${name}-data:/data -e AUTH_MODE=none -e ALLOW_NO_AUTH=1 ${name}
\`\`\`

\`AUTH_MODE=none\` leaves the app open to anyone who can reach it, as one single person: it is only good for
trying the app (add \`SEED_DEMO=1\` for sample data on an empty database). With several people, use sign-in:
\`compose.yaml\` is an example behind Traefik with OpenID Connect.

## Configuration

Everything is set with environment variables.

| Variable | Default | What it does |
| --- | --- | --- |
| \`AUTH_MODE\` | \`oidc\` if \`OIDC_ISSUER\` is set, else \`none\` | \`oidc\` or \`none\`. In production, \`none\` also needs \`ALLOW_NO_AUTH=1\`. |
| \`OIDC_ISSUER\`, \`OIDC_CLIENT_ID\`, \`OIDC_CLIENT_SECRET\`, \`APP_URL\` | | Sign-in with any OpenID Connect provider (code + PKCE). Redirect URI \`<APP_URL>/auth/callback\`, post-logout URI \`<APP_URL>/\`. |
| \`HOME_URL\` | | Address of a start page listing your apps: a home button in the header leads there. No button without it. |
| \`SEED_DEMO\` | | \`1\` with \`AUTH_MODE=none\`: sample data on an empty database. |
| \`DATA_DIR\` | \`/data\` in the image | The database (\`${name}.db\`). |
| \`PORT\` | \`3000\` | |

## Development

Node 26.

\`\`\`sh
npm install
npm run dev        # client on http://localhost:${clientPort}, API on ${apiPort}, no sign-in
npm test           # server tests (node:test)
npm run typecheck
npm run build
\`\`\`

## License

[MIT](LICENSE)
`,
);

console.log(`${title} is ready (${changed} files renamed).

Still yours to do:
  - replace the sample list: server/src/db.ts (table), server/src/app.ts (routes), server/src/demo.ts,
    client/src/Pages.tsx and client/src/ItemSheet.tsx (screens)
  - draw the icon: client/public/icons/icon.svg, then render the four PNG files next to it
  - put your name in LICENSE
  - npm install && npm run dev`);
