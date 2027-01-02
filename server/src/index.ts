import { serve } from '@hono/node-server';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createOidcAuth, readConfig } from 'oidc-app-auth';
import { createApp } from './app.ts';
import { oidcGuard, openGuard } from './auth.ts';
import { openDb } from './db.ts';
import { seedDemo } from './demo.ts';

const env = (name: string): string | undefined => process.env[name]?.trim() || undefined;
const stop = (message: string): never => {
  console.error(`${message} Stopping.`);
  process.exit(1);
};
const port = Number(env('PORT') ?? 3000);
const here = fileURLToPath(new URL('.', import.meta.url));
const dataDir = env('DATA_DIR') ?? join(here, '..', '..', 'data');
const staticDir = env('STATIC_DIR') ?? join(here, '..', '..', 'client', 'dist');

const authMode = env('AUTH_MODE') ?? (env('OIDC_ISSUER') ? 'oidc' : 'none');
if (authMode !== 'oidc' && authMode !== 'none') stop(`AUTH_MODE=${authMode} unknown: oidc or none.`);
if (authMode === 'none' && process.env.NODE_ENV === 'production' && env('ALLOW_NO_AUTH') !== '1') {
  stop('AUTH_MODE=none in production: refusing to start without ALLOW_NO_AUTH=1 (anyone who reaches the app could read and change everything).');
}
// Throws, naming what is missing, when AUTH_MODE=oidc is half configured.
const oidc = authMode === 'oidc' ? createOidcAuth({ config: readConfig(), appName: 'Starterr' }) : null;

// The home button of the header leaves for this address (a start page listing the apps); none without it.
const homeHref = env('HOME_URL');
if (homeHref && !/^https?:\/\//.test(homeHref)) stop(`HOME_URL=${homeHref} is not an http(s) address.`);

const db = openDb(join(dataDir, 'starterr.db'));
// Sample people and items, to look at the app without anyone: only without sign-in, on an empty database.
if (authMode === 'none' && env('SEED_DEMO') === '1') seedDemo(db);

const app = createApp({ db, auth: oidc ? oidcGuard(oidc) : openGuard, staticDir, homeHref });

serve({ fetch: app.fetch, port, hostname: '0.0.0.0' }, (info) => {
  console.log(`[starterr] listening on http://0.0.0.0:${info.port} (sign-in: ${authMode})`);
});
