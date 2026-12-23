// activity.db (SQLite, built into Electron's Node) in the app-data folder: time tracking sessions and
// eye break history. Only program paths, their display names, times and break outcomes are stored.
import { app } from 'electron';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import type { Session } from '../core/timeTracking';
import type { TimeReport } from '../shared/ipc';
import { log } from './log';

// 1: apps, sessions. 2: breaks (eye breaks taken, skipped, snoozed).
const SCHEMA_VERSION = 2;

export type BreakOutcome = 'taken' | 'skipped' | 'snoozed';

export class ActivityStore {
  readonly file: string;
  private readonly db: DatabaseSync;
  private readonly appIds = new Map<string, number>();
  private readonly insertSession: StatementSync;
  private readonly updateEnd: StatementSync;

  constructor(
    /** Display name for a program path the store hasn't seen before. */
    private readonly nameFor: (path: string) => string,
    dir: string = app.getPath('userData'),
  ) {
    mkdirSync(dir, { recursive: true });
    this.file = join(dir, 'activity.db');
    this.db = new DatabaseSync(this.file);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS apps (
        id INTEGER PRIMARY KEY,
        path TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY,
        app_id INTEGER NOT NULL REFERENCES apps(id),
        day TEXT NOT NULL,
        start_ms INTEGER NOT NULL,
        end_ms INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS sessions_by_day ON sessions(day);
      CREATE TABLE IF NOT EXISTS breaks (
        id INTEGER PRIMARY KEY,
        day TEXT NOT NULL,
        at_ms INTEGER NOT NULL,
        outcome TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS breaks_by_day ON breaks(day);
    `);
    const version = (this.db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
    if (version > SCHEMA_VERSION) log.warn(`activity.db is from a newer MySpace (schema ${version})`);
    else if (version < SCHEMA_VERSION) this.db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);

    this.insertSession = this.db.prepare('INSERT INTO sessions (app_id, day, start_ms, end_ms) VALUES (?, ?, ?, ?)');
    this.updateEnd = this.db.prepare('UPDATE sessions SET end_ms = ? WHERE id = ?');
    log.info(`activity history in ${this.file}`);
  }

  private appId(path: string): number {
    const known = this.appIds.get(path);
    if (known !== undefined) return known;
    const row = this.db.prepare('SELECT id FROM apps WHERE path = ?').get(path) as { id: number } | undefined;
    const id =
      row?.id ??
      Number(
        this.db.prepare('INSERT INTO apps (path, name) VALUES (?, ?)').run(path, this.nameFor(path)).lastInsertRowid,
      );
    this.appIds.set(path, id);
    return id;
  }

  /** Saves a session and returns its row, so a session still running can be extended later. */
  insert(session: Session): number {
    const r = this.insertSession.run(this.appId(session.app), session.day, session.start, session.end);
    return Number(r.lastInsertRowid);
  }

  extend(row: number, end: number): void {
    this.updateEnd.run(end, row);
  }

  /** Time per app per day, for days `from`…`to` ("YYYY-MM-DD", inclusive). */
  report(from: string, to: string): TimeReport {
    const rows = this.db
      .prepare(
        `SELECT day, app_id AS id, SUM(end_ms - start_ms) AS ms FROM sessions
         WHERE day BETWEEN ? AND ? GROUP BY day, app_id ORDER BY day, ms DESC`,
      )
      .all(from, to) as { day: string; id: number; ms: number }[];

    const days = new Map<string, TimeReport['days'][number]>();
    for (const r of rows) {
      const day = days.get(r.day) ?? { day: r.day, totalMs: 0, apps: [] };
      day.totalMs += r.ms;
      day.apps.push({ id: r.id, ms: r.ms });
      days.set(r.day, day);
    }

    const ids = [...new Set(rows.map((r) => r.id))];
    const apps = ids.length
      ? (this.db
          .prepare(`SELECT id, name, path FROM apps WHERE id IN (${ids.map(() => '?').join(',')})`)
          .all(...ids) as { id: number; name: string; path: string }[])
      : [];
    return { from, to, days: [...days.values()], apps: apps.map(({ id, name }) => ({ id, name })) };
  }

  recordBreak(day: string, at: number, outcome: BreakOutcome): void {
    this.db.prepare('INSERT INTO breaks (day, at_ms, outcome) VALUES (?, ?, ?)').run(day, at, outcome);
  }

  /** How many breaks were taken, skipped and snoozed on `day`. */
  breaksOn(day: string): Record<BreakOutcome, number> {
    const rows = this.db
      .prepare('SELECT outcome, COUNT(*) AS n FROM breaks WHERE day = ? GROUP BY outcome')
      .all(day) as { outcome: BreakOutcome; n: number }[];
    const counts: Record<BreakOutcome, number> = { taken: 0, skipped: 0, snoozed: 0 };
    for (const r of rows) if (r.outcome in counts) counts[r.outcome] = r.n;
    return counts;
  }

  /** Every app time tracking has seen, most used first. */
  apps(): { path: string; name: string }[] {
    return this.db
      .prepare(
        `SELECT a.path, a.name FROM apps a LEFT JOIN sessions s ON s.app_id = a.id
         GROUP BY a.id ORDER BY COALESCE(SUM(s.end_ms - s.start_ms), 0) DESC LIMIT 200`,
      )
      .all() as { path: string; name: string }[];
  }

  pathOf(id: number): string | null {
    const row = this.db.prepare('SELECT path FROM apps WHERE id = ?').get(id) as { path: string } | undefined;
    return row?.path ?? null;
  }

  /** Deletes every time tracking session and app (not eye breaks). Cannot be undone. */
  clear(): void {
    this.db.exec('DELETE FROM sessions; DELETE FROM apps;');
    this.appIds.clear();
    log.info('activity history cleared');
  }

  close(): void {
    this.db.close();
  }
}
