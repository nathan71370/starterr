import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export type Row = Record<string, any>;

export function openDb(path: string): DatabaseSync {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  if (path !== ':memory:') db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(`
    -- Everyone who has opened the app: the name shown to the others, kept up to date at each visit.
    CREATE TABLE IF NOT EXISTS users (
      sub TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      seen_at INTEGER NOT NULL
    );
    -- The sample list. Replace this table with what the app is about.
    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      note TEXT,
      due TEXT,
      done_at INTEGER,
      created_by TEXT NOT NULL REFERENCES users(sub),
      created_at INTEGER NOT NULL
    );
  `);
  return db;
}
