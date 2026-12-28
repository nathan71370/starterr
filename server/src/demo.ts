// Sample people and items for a first look (SEED_DEMO=1 without sign-in). Everything is invented; the days are
// counted from today so that the list always looks current.
import type { DatabaseSync } from 'node:sqlite';

const DAY = 86_400_000;
const PEOPLE: [string, string][] = [['local', ''], ['demo-ada', 'Ada'], ['demo-bob', 'Bob']];
const ITEMS: { title: string; note: string | null; dueIn: number | null; doneAgo: number | null; from: string }[] = [
  { title: 'Replace the sample list', note: 'The table is in server/src/db.ts, the routes in server/src/app.ts, the screens in client/src/Pages.tsx.', dueIn: 2, doneAgo: null, from: 'local' },
  { title: 'Draw the icon', note: 'Black square, white glyph, one small tilted yellow square.', dueIn: 5, doneAgo: null, from: 'demo-ada' },
  { title: 'Pick the one yellow element', note: null, dueIn: null, doneAgo: null, from: 'demo-bob' },
  { title: 'Write the README', note: null, dueIn: 9, doneAgo: null, from: 'local' },
  { title: 'Rename the app', note: 'npm run init <name>', dueIn: null, doneAgo: 1, from: 'local' },
  { title: 'Create the repository', note: null, dueIn: null, doneAgo: 2, from: 'demo-ada' },
];

export function seedDemo(db: DatabaseSync, now = Date.now()): void {
  if ((db.prepare('SELECT COUNT(*) AS n FROM items').get() as { n: number }).n > 0) return;
  for (const [sub, name] of PEOPLE) db.prepare('INSERT OR IGNORE INTO users (sub, name, seen_at) VALUES (?, ?, ?)').run(sub, name, now);
  ITEMS.forEach((item, i) => {
    const due = item.dueIn === null ? null : new Date(now + item.dueIn * DAY).toISOString().slice(0, 10);
    const done = item.doneAgo === null ? null : now - item.doneAgo * DAY;
    db.prepare('INSERT INTO items (title, note, due, done_at, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(item.title, item.note, due, done, item.from, now - i * 60_000);
  });
}
