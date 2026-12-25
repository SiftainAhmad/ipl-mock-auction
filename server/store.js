// SQLite persistence. The whole session is saved in one transaction after every action,
// so a crash can never leave it half-written.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { COLUMNS } from './analytics.js';

export function openStore(dir) {
  mkdirSync(join(dir, 'backups'), { recursive: true });
  const db = new DatabaseSync(join(dir, 'auction.db'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = FULL;
    -- Sorts and temporary tables stay in memory. The container's filesystem is read-only, so once
    -- the auctions outgrew SQLite's sort buffer, a spill to a temp file failed as "disk I/O error".
    PRAGMA temp_store = MEMORY;
    CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, code TEXT UNIQUE, updated INTEGER, state TEXT);
    CREATE TABLE IF NOT EXISTS tokens (token TEXT PRIMARY KEY, session TEXT, team TEXT, name TEXT, host INTEGER);
    CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, ${COLUMNS.map((c) => `${c} ${['at', 'ms'].includes(c) ? 'INTEGER' : 'TEXT'}`).join(', ')});
    CREATE INDEX IF NOT EXISTS events_at ON events (at);
  `);
  const addEvent = db.prepare(`INSERT INTO events (${COLUMNS.join(', ')}) VALUES (${COLUMNS.map(() => '?').join(', ')})`);
  const upsert = db.prepare(`INSERT INTO sessions (id, code, updated, state) VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET updated = excluded.updated, state = excluded.state`);

  return {
    all: () =>
      db
        .prepare('SELECT state, updated FROM sessions ORDER BY updated DESC')
        .all()
        .map((r) => ({ ...JSON.parse(r.state), updatedAt: r.updated })),
    // touch = false keeps the last-activity time (used when re-saving on startup).
    save(s, { touch = true } = {}) {
      if (touch || !s.updatedAt) s.updatedAt = Date.now();
      upsert.run(s.id, s.code, s.updatedAt, JSON.stringify(s));
    },
    // A readable copy on disk, written atomically, in case the database file is ever damaged.
    backup(s) {
      const file = join(dir, 'backups', `${s.code}.json`);
      writeFileSync(`${file}.tmp`, JSON.stringify(s));
      renameSync(`${file}.tmp`, file);
    },
    remove(id) {
      db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
      db.prepare('DELETE FROM tokens WHERE session = ?').run(id);
    },
    token: (t) => db.prepare('SELECT * FROM tokens WHERE token = ?').get(String(t || '')),
    addToken: (t, session, teamId, name, host) =>
      db.prepare('INSERT INTO tokens VALUES (?, ?, ?, ?, ?)').run(t, session, teamId, name, host ? 1 : 0),
    // Teams somebody has joined, for votes (a team nobody ever opened cannot vote).
    joinedTeams: (session) =>
      db
        .prepare('SELECT DISTINCT team FROM tokens WHERE session = ? AND team IS NOT NULL')
        .all(session)
        .map((r) => r.team),
    dropTeamTokens: (session, teamId) => db.prepare('DELETE FROM tokens WHERE session = ? AND team = ?').run(session, teamId),
    // Usage analytics (see analytics.js). Never allowed to break the game, so failures are only logged.
    event(e) {
      try {
        addEvent.run(...COLUMNS.map((c) => (c === 'at' ? (e.at ?? Date.now()) : (e[c] ?? null))));
      } catch (err) {
        console.error('analytics', err.message);
      }
    },
    events: (since = 0) => db.prepare(`SELECT ${COLUMNS.join(', ')} FROM events WHERE at >= ? ORDER BY at`).all(since),
    purgeEvents: (before) => db.prepare('DELETE FROM events WHERE at < ?').run(before).changes,
    ping: () => db.prepare('SELECT 1').get(),
    close: () => db.close(),
  };
}
