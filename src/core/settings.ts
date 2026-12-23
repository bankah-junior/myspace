// The saved settings: their shape, their defaults, and how a file read from disk is checked.
// Pure logic: no file access here (that's src/main/settingsStore.ts).
//
// A settings file can be old, hand-edited or damaged. Reading it never fails: each field that is
// missing or wrong falls back to its default, the rest are kept, and every problem is reported.
import type { DisplayKey } from './displays';
import type { CardPlacement, FollowMode, OverlayMode, RestoreMode, Theme } from '../shared/ipc';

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
  appearance: {
    theme: Theme;
  };
}

export function defaultSettings(): Settings {
  return {
    version: SETTINGS_VERSION,
    focus: { enabled: false, mode: 'blur', follow: 'click', exemptDisplays: [] },
    onlooker: { enabled: false, restore: 'auto', cardPlacement: 'all' },
    appearance: { theme: 'system' },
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
  const appearance = r.section(raw, 'appearance');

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
    appearance: {
      theme: r.oneOf(appearance.theme, ['system', 'light', 'dark'] as const, d.appearance.theme, 'appearance.theme'),
    },
  };
  return { settings, problems: r.problems };
}
