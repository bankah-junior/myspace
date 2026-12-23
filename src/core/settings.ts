// The saved settings: their shape, their defaults, and how a file read from disk is checked.
// Pure logic: no file access here (that's src/main/settingsStore.ts).
//
// A settings file can be old, hand-edited or damaged. Reading it never fails: each field that is
// missing or wrong falls back to its default, the rest are kept, and every problem is reported.
import type { DisplayKey } from './displays';
import {
  MINUTES_PER_DAY,
  type AppRef,
  type AppRules,
  type BlockKind,
  type Schedule,
  type Session,
  type SiteRules,
} from '../shared/ipc';
import { normalizeDomain } from '../shared/sites';
import { DEFAULT_IDLE_MINUTES, IDLE_MINUTES } from './timeTracking';
import type {
  BreakStyle,
  CardPlacement,
  FollowMode,
  IdleMinutes,
  OverlayMode,
  RestoreMode,
  Theme,
} from '../shared/ipc';

/** 2: apps and sites are blocked on their own timings (was one shared session and schedules). */
export const SETTINGS_VERSION = 2;

export interface Settings {
  version: typeof SETTINGS_VERSION;
  focus: {
    enabled: boolean;
    mode: OverlayMode;
    follow: FollowMode;
    /** Screens kept sharp. Empty: every screen is blurred. */
    exemptDisplays: DisplayKey[];
  };
  onlooker: {
    enabled: boolean;
    restore: RestoreMode;
    cardPlacement: CardPlacement;
  };
  tracking: {
    enabled: boolean;
    idleMinutes: IdleMinutes;
  };
  eyes: {
    enabled: boolean;
    style: BreakStyle;
  };
  /** Each kind keeps a session started by hand with an end time, so it survives a restart. */
  blocking: {
    apps: AppRules & { session: Session | null };
    sites: SiteRules & { session: Session | null };
  };
  appearance: {
    theme: Theme;
  };
  general: {
    /** The one-time note that closing the window leaves MySpace running in the tray. */
    trayNoteShown: boolean;
  };
  /** The update check is the only thing that goes online, so it's off until the user says yes. */
  updates: {
    enabled: boolean;
    /** The one-time question has been answered (either way). */
    asked: boolean;
  };
}

export function defaultSettings(): Settings {
  return {
    version: SETTINGS_VERSION,
    focus: { enabled: false, mode: 'blur', follow: 'click', exemptDisplays: [] },
    onlooker: { enabled: false, restore: 'auto', cardPlacement: 'all' },
    tracking: { enabled: false, idleMinutes: DEFAULT_IDLE_MINUTES },
    eyes: { enabled: false, style: 'card' },
    blocking: {
      apps: { mode: 'block', blockList: [], allowList: [], schedules: [], session: null },
      sites: { list: [], schedules: [], session: null },
    },
    appearance: { theme: 'system' },
    general: { trayNoteShown: false },
    updates: { enabled: false, asked: false },
  };
}

export interface ParseResult {
  settings: Settings;
  /** What was wrong, one line each, for the log. Empty for a good file. */
  problems: string[];
}

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

class Reader {
  readonly problems: string[] = [];

  section(parent: Obj, key: string, path = key): Obj {
    const value = parent[key];
    if (value === undefined) return {};
    if (isObj(value)) return value;
    this.problems.push(`${path}: expected an object`);
    return {};
  }

  oneOf<T>(value: unknown, allowed: readonly T[], fallback: T, path: string): T {
    if (value === undefined) return fallback;
    if (allowed.includes(value as T)) return value as T;
    this.problems.push(`${path}: ${JSON.stringify(value)} is not one of ${allowed.join(', ')}`);
    return fallback;
  }

  bool(value: unknown, fallback: boolean, path: string): boolean {
    if (value === undefined) return fallback;
    if (typeof value === 'boolean') return value;
    this.problems.push(`${path}: expected true or false`);
    return fallback;
  }

  /** A list whose items are each checked by `read`; bad items are skipped and reported. */
  list<T>(value: unknown, path: string, what: string, read: (item: unknown) => T | null): T[] {
    if (value === undefined) return [];
    if (!Array.isArray(value)) {
      this.problems.push(`${path}: expected a list`);
      return [];
    }
    const out: T[] = [];
    value.forEach((item: unknown, i) => {
      const ok = read(item);
      if (ok === null) this.problems.push(`${path}[${i}]: not ${what}, skipped`);
      else out.push(ok);
    });
    return out;
  }

  apps(value: unknown, path: string): AppRef[] {
    const seen = new Set<string>();
    return this.list(value, path, 'an app', (item) => {
      if (!isObj(item) || typeof item.path !== 'string' || typeof item.name !== 'string') return null;
      const p = item.path.trim();
      // A full Windows path to a program, at most 1024 characters.
      if (p.length > 1024 || !/^[a-z]:\\.+\.exe$/i.test(p) || seen.has(p.toLowerCase())) return null;
      seen.add(p.toLowerCase());
      return { path: p, name: item.name.trim().slice(0, 100) || p };
    });
  }

  /** Weekly schedules. `kind` says what their particular targets are: app paths or domains. */
  schedules(value: unknown, path: string, kind: BlockKind): Schedule[] {
    const minute = (v: unknown, max: number): v is number =>
      Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;
    const target = (t: unknown): string | null => {
      if (typeof t !== 'string') return null;
      if (kind === 'sites') return normalizeDomain(t) === t ? t : null;
      return t.length <= 1024 && /^[a-z]:\\.+\.exe$/i.test(t) ? t : null;
    };
    const items = this.list(value, path, 'a schedule', (item) => {
      if (!isObj(item) || typeof item.id !== 'string' || !/^[\w-]{1,40}$/.test(item.id)) return null;
      // End may be midnight at the end of the day (all day: 0 to 24:00).
      if (!minute(item.start, MINUTES_PER_DAY - 1) || !minute(item.end, MINUTES_PER_DAY) || item.start === item.end) {
        return null;
      }
      if (!Array.isArray(item.days) || !item.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) return null;
      if (typeof item.enabled !== 'boolean') return null;
      // Before version 2 schedules had no targets: they blocked everything.
      let targets: Schedule['targets'] = 'all';
      if (item.targets !== undefined && item.targets !== 'all') {
        if (!Array.isArray(item.targets) || item.targets.length > 500) return null;
        const read = item.targets.map(target);
        if (read.some((t) => t === null)) return null;
        targets = [...new Set(read as string[])];
      }
      const days = [...new Set(item.days as number[])].sort((a, b) => a - b);
      return { id: item.id, days, start: item.start, end: item.end, enabled: item.enabled, targets };
    });
    return items.slice(0, 20);
  }

  sites(value: unknown, path: string): string[] {
    const seen = new Set<string>();
    return this.list(value, path, 'a website', (item) => {
      const d = typeof item === 'string' ? normalizeDomain(item) : null;
      if (!d || d !== item || seen.has(d)) return null;
      seen.add(d);
      return d;
    }).slice(0, 500);
  }

  session(value: unknown, path: string): Session | null {
    if (value === undefined || value === null) return null;
    const ok =
      isObj(value) &&
      Number.isFinite(value.startedAt) &&
      Number.isFinite(value.endsAt) &&
      (value.endsAt as number) > (value.startedAt as number);
    if (!ok) {
      this.problems.push(`${path}: not a session, ignored`);
      return null;
    }
    return { startedAt: value.startedAt as number, endsAt: value.endsAt as number };
  }

  displays(value: unknown, path: string): DisplayKey[] {
    if (value === undefined) return [];
    if (!Array.isArray(value)) {
      this.problems.push(`${path}: expected a list`);
      return [];
    }
    const keys: DisplayKey[] = [];
    value.forEach((item: unknown, i) => {
      const ok =
        isObj(item) &&
        typeof item.id === 'number' &&
        typeof item.label === 'string' &&
        Number.isInteger(item.width) &&
        Number.isInteger(item.height) &&
        (item.width as number) > 0 &&
        (item.height as number) > 0;
      if (!ok) {
        this.problems.push(`${path}[${i}]: not a screen, skipped`);
        return;
      }
      const { id, label, width, height } = item as unknown as DisplayKey;
      keys.push({ id, label, width, height });
    });
    return keys;
  }
}

/** Version 1 kept one shared set of sessions and schedules for apps and sites. Version 2 gives each its
 * own: both start with the old schedules, so nothing blocks differently after updating. */
function migrateBlocking(raw: Record<string, unknown>): Record<string, unknown> {
  const b = raw.blocking;
  const old =
    isObj(b) && !('apps' in b) && ['mode', 'blockList', 'allowList', 'schedules', 'session'].some((k) => k in b);
  if (!old) return raw;
  const { sites, ...apps } = b;
  const schedules: unknown[] = Array.isArray(b.schedules) ? b.schedules : [];
  const copy = (s: unknown): unknown =>
    isObj(s) && typeof s.id === 'string' ? { ...s, id: `${s.id.slice(0, 34)}-sites` } : s;
  return {
    ...raw,
    blocking: { apps, sites: { list: sites, schedules: schedules.map(copy), session: b.session } },
  };
}

export function parseSettings(input: unknown): ParseResult {
  const d = defaultSettings();
  if (!isObj(input)) return { settings: d, problems: ['settings: expected an object, using defaults'] };

  const r = new Reader();
  const version = input.version;
  if (version !== undefined && typeof version !== 'number') r.problems.push('version: expected a number');
  if (typeof version === 'number' && version > SETTINGS_VERSION) {
    r.problems.push(`version ${version} is newer than this app understands (${SETTINGS_VERSION}); reading what it can`);
  }
  // Migrations: transform the file from version N to N+1 before reading it.
  const raw = migrateBlocking(input);

  const focus = r.section(raw, 'focus');
  const onlooker = r.section(raw, 'onlooker');
  const tracking = r.section(raw, 'tracking');
  const eyes = r.section(raw, 'eyes');
  const blocking = r.section(raw, 'blocking');
  const apps = r.section(blocking, 'apps', 'blocking.apps');
  const sites = r.section(blocking, 'sites', 'blocking.sites');
  const appearance = r.section(raw, 'appearance');
  const general = r.section(raw, 'general');
  const updates = r.section(raw, 'updates');

  const settings: Settings = {
    version: SETTINGS_VERSION,
    focus: {
      enabled: r.bool(focus.enabled, d.focus.enabled, 'focus.enabled'),
      mode: r.oneOf(focus.mode, ['blur', 'dim'] as const, d.focus.mode, 'focus.mode'),
      follow: r.oneOf(focus.follow, ['click', 'hover'] as const, d.focus.follow, 'focus.follow'),
      exemptDisplays: r.displays(focus.exemptDisplays, 'focus.exemptDisplays'),
    },
    onlooker: {
      enabled: r.bool(onlooker.enabled, d.onlooker.enabled, 'onlooker.enabled'),
      restore: r.oneOf(onlooker.restore, ['auto', 'manual'] as const, d.onlooker.restore, 'onlooker.restore'),
      cardPlacement: r.oneOf(
        onlooker.cardPlacement,
        ['all', 'main'] as const,
        d.onlooker.cardPlacement,
        'onlooker.cardPlacement',
      ),
    },
    tracking: {
      enabled: r.bool(tracking.enabled, d.tracking.enabled, 'tracking.enabled'),
      idleMinutes: r.oneOf(tracking.idleMinutes, IDLE_MINUTES, d.tracking.idleMinutes, 'tracking.idleMinutes'),
    },
    eyes: {
      enabled: r.bool(eyes.enabled, d.eyes.enabled, 'eyes.enabled'),
      style: r.oneOf(eyes.style, ['card', 'screen', 'notification'] as const, d.eyes.style, 'eyes.style'),
    },
    blocking: {
      apps: {
        mode: r.oneOf(apps.mode, ['block', 'allow'] as const, d.blocking.apps.mode, 'blocking.apps.mode'),
        blockList: r.apps(apps.blockList, 'blocking.apps.blockList'),
        allowList: r.apps(apps.allowList, 'blocking.apps.allowList'),
        schedules: r.schedules(apps.schedules, 'blocking.apps.schedules', 'apps'),
        session: r.session(apps.session, 'blocking.apps.session'),
      },
      sites: {
        list: r.sites(sites.list, 'blocking.sites.list'),
        schedules: r.schedules(sites.schedules, 'blocking.sites.schedules', 'sites'),
        session: r.session(sites.session, 'blocking.sites.session'),
      },
    },
    appearance: {
      theme: r.oneOf(appearance.theme, ['system', 'light', 'dark'] as const, d.appearance.theme, 'appearance.theme'),
    },
    general: {
      trayNoteShown: r.bool(general.trayNoteShown, d.general.trayNoteShown, 'general.trayNoteShown'),
    },
    updates: {
      enabled: r.bool(updates.enabled, d.updates.enabled, 'updates.enabled'),
      asked: r.bool(updates.asked, d.updates.asked, 'updates.asked'),
    },
  };
  return { settings, problems: r.problems };
}
