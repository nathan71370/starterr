import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { OidcAuth, SessionCheck } from 'oidc-app-auth';
import { createApp, type AppOptions } from './app.ts';
import { oidcGuard, viewerGuard, type Guard, type Viewer } from './auth.ts';
import { openDb } from './db.ts';
import { seedDemo } from './demo.ts';

/** The real guard over a sign-in service that answers `check` for every request. */
const provider = (check: SessionCheck): Guard =>
  oidcGuard({ config: {} as OidcAuth['config'], loginPath: () => '/auth/login', accountPath: () => '/auth/account', endSessionCookies: () => [], handle: async () => null, check: async () => check });

const json = (body: unknown, method = 'POST') => ({ method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

const NOW = Date.parse('2026-12-24T12:00:00Z');
const ITEM = { title: 'Water the plants', note: 'Not the cactus.', due: '2026-12-31' };

/** One database, one clock that can be moved, and one app per person over them. */
function setup() {
  const db = openDb(':memory:');
  const clock = { now: NOW };
  const as = (sub: string, name: string) => createApp({ db, auth: viewerGuard({ sub, name, signedIn: true } satisfies Viewer), now: () => clock.now } satisfies AppOptions);
  const ada = as('u1', 'Ada');
  const bob = as('u2', 'Bob');
  const state = async (app = ada) => (await app.request('/api/state')).json();
  const add = async (fields: Record<string, unknown> = {}, app = ada) => {
    const res = await app.request('/api/items', json({ ...ITEM, ...fields }));
    assert.equal(res.status, 201);
    return (await res.json()).added as number;
  };
  return { db, clock, ada, bob, state, add };
}

test('closed without a session; health stays open', async () => {
  const db = openDb(':memory:');
  const app = createApp({ db, auth: provider({ status: 'signedOut', setCookies: [] }) });
  assert.equal((await app.request('/api/health')).status, 200);
  const res = await app.request('/api/state');
  assert.equal(res.status, 401);
  assert.equal((await res.json()).loginUrl, '/auth/login');
  assert.equal((await app.request('/')).status, 302);
  assert.equal((await app.request('/api/items', json(ITEM))).status, 401);
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n, 0);
});

test('the viewer comes from the provider, with the account link', async () => {
  const user = { sub: 'u1', name: 'Ada', groups: [], isAdmin: false };
  const app = createApp({ db: openDb(':memory:'), auth: provider({ status: 'ok', user, setCookies: [] }), now: () => NOW });
  const s = await (await app.request('/api/state')).json();
  assert.deepEqual(s.me, { sub: 'u1', name: 'Ada', signedIn: true, accountHref: '/auth/account' });
  assert.deepEqual(s.people, [{ sub: 'u1', name: 'Ada' }]);
  assert.deepEqual(s.items, []);
  assert.equal(s.homeHref, undefined);
});

test('the home address set for the instance reaches the client', async () => {
  const app = createApp({ db: openDb(':memory:'), auth: viewerGuard({ sub: 'u1', name: 'Ada', signedIn: true }), homeHref: 'https://start.example.com', now: () => NOW });
  assert.equal((await (await app.request('/api/state')).json()).homeHref, 'https://start.example.com');
});

test('writes from another site are refused', async () => {
  const { ada } = setup();
  assert.equal((await ada.request('/api/items', { ...json(ITEM), headers: { 'content-type': 'application/json', 'sec-fetch-site': 'cross-site' } })).status, 403);
  assert.equal((await ada.request('/api/items', { ...json(ITEM), headers: { 'content-type': 'application/json', origin: 'https://elsewhere.example', host: 'starterr.example' } })).status, 403);
});

test('an item has a title, maybe a note and a day; the list is latest first', async () => {
  const { bob, clock, state, add } = setup();
  const first = await add();
  clock.now += 1000;
  const second = await add({ title: '  Call   Bob ', note: '', due: null }, bob);
  const s = await state();
  assert.deepEqual(s.items, [
    { id: second, title: 'Call Bob', note: null, due: null, doneAt: null, createdBy: 'u2' },
    { id: first, title: 'Water the plants', note: 'Not the cactus.', due: '2026-12-31', doneAt: null, createdBy: 'u1' },
  ]);
  assert.deepEqual(s.people, [{ sub: 'u1', name: 'Ada' }, { sub: 'u2', name: 'Bob' }]);
});

test('what is not an item is refused', async () => {
  const { ada, state } = setup();
  for (const bad of [{ title: '' }, { title: '   ' }, { title: 7 }, { title: 'x'.repeat(121) }, { note: 'x'.repeat(1001) }, { note: 3 }, { due: '2026-02-30' }, { due: 'tomorrow' }, { due: 20261231 }]) {
    assert.equal((await ada.request('/api/items', json({ ...ITEM, ...bad }))).status, 400, JSON.stringify(bad));
  }
  assert.equal((await ada.request('/api/items', { method: 'POST', body: 'not json' })).status, 400);
  assert.equal((await ada.request('/api/items', json([ITEM]))).status, 400);
  assert.deepEqual((await state()).items, []);
});

test('only whoever added an item changes or deletes it', async () => {
  const { ada, bob, state, add } = setup();
  const id = await add();
  assert.equal((await bob.request(`/api/items/${id}`, json({ ...ITEM, title: 'Mine now' }, 'PATCH'))).status, 403);
  assert.equal((await bob.request(`/api/items/${id}`, { method: 'DELETE' })).status, 403);
  assert.equal((await ada.request(`/api/items/${id}`, json({ title: 'Water the garden' }, 'PATCH'))).status, 200);
  assert.deepEqual((await state()).items[0], { id, title: 'Water the garden', note: null, due: null, doneAt: null, createdBy: 'u1' });
  assert.equal((await ada.request(`/api/items/${id}`, json({ title: '' }, 'PATCH'))).status, 400);
  assert.equal((await ada.request(`/api/items/${id}`, { method: 'DELETE' })).status, 200);
  assert.deepEqual((await state()).items, []);
  assert.equal((await ada.request(`/api/items/${id}`, { method: 'DELETE' })).status, 404);
  assert.equal((await ada.request('/api/items/abc', { method: 'DELETE' })).status, 404);
});

test('anyone ticks an item and puts it back; the first tick keeps its time', async () => {
  const { ada, bob, clock, state, add } = setup();
  const id = await add();
  assert.equal((await bob.request(`/api/items/${id}/done`, json({ done: true }, 'PUT'))).status, 200);
  assert.equal((await state()).items[0].doneAt, NOW);
  clock.now += 5000;
  await ada.request(`/api/items/${id}/done`, json({ done: true }, 'PUT'));
  assert.equal((await state()).items[0].doneAt, NOW);
  await ada.request(`/api/items/${id}/done`, json({ done: false }, 'PUT'));
  assert.equal((await state()).items[0].doneAt, null);
  assert.equal((await ada.request(`/api/items/${id}/done`, json({ done: 'yes' }, 'PUT'))).status, 400);
  assert.equal((await ada.request('/api/items/999/done', json({ done: true }, 'PUT'))).status, 404);
});

test('the demo fills an empty database once', async () => {
  const { db, state } = setup();
  seedDemo(db, NOW);
  const n = (await state()).items.length;
  assert.ok(n > 0);
  seedDemo(db, NOW);
  assert.equal((await state()).items.length, n);
  assert.ok((await state()).items.some((i: { doneAt: number | null }) => i.doneAt !== null));
});

test('unknown API paths answer 404', async () => {
  const { ada } = setup();
  assert.equal((await ada.request('/api/nope')).status, 404);
});
