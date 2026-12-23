// The saved settings: their shape, their defaults, and how a file read from disk is checked.
// Pure logic: no file access here (that's src/main/settingsStore.ts).
//
// A settings file can be old, hand-edited or damaged. Reading it never fails: each field that is
// missing or wrong falls back to its default, the rest are kept, and every problem is reported.
import type { DisplayKey } from './displays';
import { MINUTES_PER_DAY, type AppRef, type BlockMode, type Schedule, type Session } from '../shared/ipc';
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

export const SETTINGS_VERSION = 1;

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
  blocking: {
    mode: BlockMode;
    blockList: AppRef[];
    allowList: AppRef[];
    schedules: Schedule[];
    sites: string[];
    /** A session started by hand with an end time, kept so it survives a restart. */
    session: Session | null;
  };
  appearance: {
    theme: Theme;
  };
  general: {
    /** The one-time note that closing the window leaves MySpace running in the tray. */
    trayNoteShown: boolean;
  };
}

export function defaultSettings(): Settings {
  return {
    version: SETTINGS_VERSION,
    focus: { enabled: false, mode: 'blur', follow: 'click', exemptDisplays: [] },
    onlooker: { enabled: false, restore: 'auto', cardPlacement: 'all' },
    tracking: { enabled: false, idleMinutes: DEFAULT_IDLE_MINUTES },
    eyes: { enabled: false, style: 'card' },
    blocking: { mode: 'block', blockList: [], allowList: [], schedules: [], sites: [], session: null },
    appearance: { theme: 'system' },
    general: { trayNoteShown: false },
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

  section(parent: Obj, key: string): Obj {
    const value = parent[key];
    if (value === undefined) return {};
    if (isObj(value)) return value;
    this.problems.push(`${key}: expected an object`);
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

  schedules(value: unknown, path: string): Schedule[] {
    const minute = (v: unknown): v is number =>
      Number.isInteger(v) && (v as number) >= 0 && (v as number) < MINUTES_PER_DAY;
    const items = this.list(value, path, 'a schedule', (item) => {
      if (!isObj(item) || typeof item.id !== 'string' || !/^[\w-]{1,40}$/.test(item.id)) return null;
      if (!minute(item.start) || !minute(item.end) || item.start === item.end) return null;
      if (!Array.isArray(item.days) || !item.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) return null;
      if (typeof item.enabled !== 'boolean') return null;
      const days = [...new Set(item.days as number[])].sort((a, b) => a - b);
      return { id: item.id, days, start: item.start, end: item.end, enabled: item.enabled };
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
    return { startedAt: value.startedAt as number, endsAt: value.endsAt as number, scheduleId: null };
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

export function parseSettings(raw: unknown): ParseResult {
  const d = defaultSettings();
  if (!isObj(raw)) return { settings: d, problems: ['settings: expected an object, using defaults'] };

  const r = new Reader();
  const version = raw.version;
  if (version !== undefined && typeof version !== 'number') r.problems.push('version: expected a number');
  if (typeof version === 'number' && version > SETTINGS_VERSION) {
    r.problems.push(`version ${version} is newer than this app understands (${SETTINGS_VERSION}); reading what it can`);
  }
  // Future migrations go here: transform `raw` from version N to N+1 before reading it.

  const focus = r.section(raw, 'focus');
  const onlooker = r.section(raw, 'onlooker');
  const tracking = r.section(raw, 'tracking');
  const eyes = r.section(raw, 'eyes');
  const blocking = r.section(raw, 'blocking');
  const appearance = r.section(raw, 'appearance');
  const general = r.section(raw, 'general');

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
      mode: r.oneOf(blocking.mode, ['block', 'allow'] as const, d.blocking.mode, 'blocking.mode'),
      blockList: r.apps(blocking.blockList, 'blocking.blockList'),
      allowList: r.apps(blocking.allowList, 'blocking.allowList'),
      schedules: r.schedules(blocking.schedules, 'blocking.schedules'),
      sites: r.sites(blocking.sites, 'blocking.sites'),
      session: r.session(blocking.session, 'blocking.session'),
    },
    appearance: {
      theme: r.oneOf(appearance.theme, ['system', 'light', 'dark'] as const, d.appearance.theme, 'appearance.theme'),
    },
    general: {
      trayNoteShown: r.bool(general.trayNoteShown, d.general.trayNoteShown, 'general.trayNoteShown'),
    },
  };
  return { settings, problems: r.problems };
}
