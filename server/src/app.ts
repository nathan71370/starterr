import { Hono } from 'hono';
import { serveStatic } from '@hono/node-server/serve-static';
import type { Context } from 'hono';
import type { DatabaseSync } from 'node:sqlite';
import { viewerOf, type Guard } from './auth.ts';
import type { Row } from './db.ts';

export interface AppOptions {
  db: DatabaseSync;
  auth: Guard;
  staticDir?: string;
  /** Where the home button of the header leads; no button without it. */
  homeHref?: string;
  now?: () => number;
}

/** A trimmed text of at most `max` characters; null when empty, undefined when it is not acceptable. */
const readText = (v: unknown, max: number): string | null | undefined => {
  if (v === undefined) return null;
  if (v !== null && typeof v !== 'string') return undefined;
  const text = (v ?? '').replace(/\r\n?/g, '\n').trim();
  return text.length > max ? undefined : text || null;
};

/** A real calendar day, YYYY-MM-DD; null when empty, undefined when it is not acceptable. */
const readDay = (v: unknown): string | null | undefined => {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return undefined;
  const ms = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === v ? v : undefined;
};

interface ItemFields { title: string; note: string | null; due: string | null }

/** What an item is, as sent by the client. Null when something is wrong. */
function readItem(body: Record<string, unknown>): ItemFields | null {
  const title = readText(body.title, 120);
  const note = readText(body.note, 1000);
  const due = readDay(body.due);
  if (!title || note === undefined || due === undefined) return null;
  return { title: title.replace(/\s+/g, ' '), note, due };
}

export function createApp({ db, auth, staticDir, homeHref, now = Date.now }: AppOptions): Hono {
  const app = new Hono();
  const fail = (c: Context, status: 400 | 401 | 403 | 404 | 409, error: string) => c.json({ error }, status);
  const readBody = async (c: Context): Promise<Record<string, unknown> | null> => {
    try {
      const v: unknown = JSON.parse((await c.req.text()) || '{}');
      return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };

  app.use('*', async (c, next) => {
    await next();
    c.header('x-content-type-options', 'nosniff');
    c.header('x-frame-options', 'DENY');
    c.header('referrer-policy', 'strict-origin-when-cross-origin');
    c.header('x-robots-tag', 'noindex, nofollow');
  });
  app.get('/robots.txt', (c) => c.text('User-agent: *\nDisallow: /\n'));
  app.get('/api/health', (c) => c.json({ ok: true }));

  app.use('*', auth);

  // Writes must come from the app itself.
  app.use('/api/*', async (c, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(c.req.method)) {
      const site = c.req.header('sec-fetch-site');
      if (site ? site !== 'same-origin' && site !== 'none' : false) return fail(c, 403, 'forbidden_origin');
      if (!site) {
        const origin = c.req.header('origin');
        const host = c.req.header('host');
        if (origin && host && URL.parse(origin)?.host !== host) return fail(c, 403, 'forbidden_origin');
      }
    }
    await next();
  });
  // Whoever comes in is remembered, with the name the provider gives today.
  app.use('/api/*', async (c, next) => {
    const me = viewerOf(c);
    db.prepare('INSERT INTO users (sub, name, seen_at) VALUES (?, ?, ?) ON CONFLICT(sub) DO UPDATE SET name = excluded.name, seen_at = excluded.seen_at').run(me.sub, me.name, now());
    await next();
  });
  app.onError((err, c) => {
    console.error('[starterr]', err);
    return c.json({ error: 'server_error' }, 500);
  });

  const getItem = (c: Context): Row | undefined => {
    const id = Number(c.req.param('id'));
    return Number.isInteger(id) ? (db.prepare('SELECT * FROM items WHERE id = ?').get(id) as Row | undefined) : undefined;
  };

  /** Everything the screens need, in one answer: every change sends it back. */
  const state = (c: Context) => {
    const people = db.prepare('SELECT sub, name FROM users ORDER BY name COLLATE NOCASE, sub').all() as Row[];
    const items = db.prepare('SELECT * FROM items ORDER BY created_at DESC, id DESC').all() as Row[];
    return {
      me: viewerOf(c),
      homeHref,
      people: people.map((p) => ({ sub: p.sub as string, name: p.name as string })),
      items: items.map((i) => ({
        id: i.id as number,
        title: i.title as string,
        note: i.note as string | null,
        due: i.due as string | null,
        doneAt: i.done_at as number | null,
        createdBy: i.created_by as string,
      })),
    };
  };

  app.get('/api/state', (c) => c.json(state(c)));

  app.post('/api/items', async (c) => {
    const body = await readBody(c);
    const f = body && readItem(body);
    if (!f) return fail(c, 400, 'invalid');
    const id = Number(db.prepare('INSERT INTO items (title, note, due, created_by, created_at) VALUES (?, ?, ?, ?, ?)').run(f.title, f.note, f.due, viewerOf(c).sub, now()).lastInsertRowid);
    return c.json({ ...state(c), added: id }, 201);
  });

  // Changed by whoever added it.
  app.patch('/api/items/:id', async (c) => {
    const row = getItem(c);
    if (!row) return fail(c, 404, 'not_found');
    if (row.created_by !== viewerOf(c).sub) return fail(c, 403, 'not_yours');
    const body = await readBody(c);
    const f = body && readItem(body);
    if (!f) return fail(c, 400, 'invalid');
    db.prepare('UPDATE items SET title = ?, note = ?, due = ? WHERE id = ?').run(f.title, f.note, f.due, row.id);
    return c.json(state(c));
  });

  // Anyone ticks an item or puts it back.
  app.put('/api/items/:id/done', async (c) => {
    const row = getItem(c);
    if (!row) return fail(c, 404, 'not_found');
    const body = await readBody(c);
    if (!body || typeof body.done !== 'boolean') return fail(c, 400, 'invalid');
    db.prepare('UPDATE items SET done_at = ? WHERE id = ?').run(body.done ? ((row.done_at as number | null) ?? now()) : null, row.id);
    return c.json(state(c));
  });

  // Gone for everyone: only whoever added it.
  app.delete('/api/items/:id', (c) => {
    const row = getItem(c);
    if (!row) return fail(c, 404, 'not_found');
    if (row.created_by !== viewerOf(c).sub) return fail(c, 403, 'not_yours');
    db.prepare('DELETE FROM items WHERE id = ?').run(row.id);
    return c.json(state(c));
  });

  app.all('/api/*', (c) => fail(c, 404, 'not_found'));

  if (staticDir) {
    app.use('/*', async (c, next) => {
      await next();
      if (c.res.status !== 200) c.header('cache-control', 'no-store');
      else c.header('cache-control', c.req.path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache');
    });
    app.use('/*', serveStatic({ root: staticDir }));
    app.all('/assets/*', (c) => c.text('not found', 404));
    app.all('/icons/*', (c) => c.text('not found', 404));
    app.get('/*', serveStatic({ root: staticDir, path: 'index.html' }));
  }
  return app;
}
