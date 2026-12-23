import { describe, expect, it } from 'vitest';
import { defaultSettings, parseSettings, SETTINGS_VERSION, type Settings } from './settings';

const full: Settings = {
  version: SETTINGS_VERSION,
  focus: {
    enabled: true,
    mode: 'dim',
    follow: 'hover',
    exemptDisplays: [{ id: 7, label: 'DELL P2419H', width: 1366, height: 768 }],
  },
  onlooker: { enabled: true, restore: 'manual', cardPlacement: 'main' },
  tracking: { enabled: true, idleMinutes: 10 },
  eyes: { enabled: true, style: 'screen' },
  blocking: {
    apps: {
      mode: 'block',
      blockList: [{ path: 'C:\\Games\\Steam.exe', name: 'Steam' }],
      allowList: [{ path: 'C:\\Code\\Code.exe', name: 'Visual Studio Code' }],
      schedules: [
        { id: 'mornings', days: [1, 2, 3, 4, 5], start: 540, end: 720, enabled: true, targets: 'all' },
        { id: 'games', days: [0, 6], start: 0, end: 1440, enabled: true, targets: ['C:\\Games\\Steam.exe'] },
      ],
      session: { startedAt: 1000, endsAt: 2000 },
    },
    sites: {
      list: ['youtube.com', 'reddit.com'],
      schedules: [{ id: 'evenings', days: [1], start: 1200, end: 120, enabled: false, targets: ['youtube.com'] }],
      session: null,
    },
  },
  appearance: { theme: 'dark' },
  general: { trayNoteShown: true },
  updates: { enabled: true, asked: true },
};

describe('parseSettings', () => {
  it('reads back what was saved', () => {
    const r = parseSettings(JSON.parse(JSON.stringify(full)));
    expect(r).toEqual({ settings: full, problems: [] });
  });

  it('follows the active window unless hover was chosen', () => {
    expect(defaultSettings().focus.follow).toBe('click');
    const r = parseSettings({ focus: { follow: 'eyes' } });
    expect(r.settings.focus.follow).toBe('click');
    expect(r.problems).toEqual(['focus.follow: "eyes" is not one of click, hover']);
  });

  it('keeps time tracking off with a 5-minute idle limit by default', () => {
    expect(defaultSettings().tracking).toEqual({ enabled: false, idleMinutes: 5 });
    const r = parseSettings({ tracking: { enabled: true, idleMinutes: 7 } });
    expect(r.settings.tracking).toEqual({ enabled: true, idleMinutes: 5 });
    expect(r.problems).toEqual(['tracking.idleMinutes: 7 is not one of 2, 5, 10, 15']);
  });

  it('keeps the update check off and unasked by default', () => {
    expect(defaultSettings().updates).toEqual({ enabled: false, asked: false });
    const r = parseSettings({ updates: { enabled: 'yes', asked: true } });
    expect(r.settings.updates).toEqual({ enabled: false, asked: true });
    expect(r.problems).toEqual(['updates.enabled: expected true or false']);
  });

  it('keeps eye breaks off, with the card reminder, by default', () => {
    expect(defaultSettings().eyes).toEqual({ enabled: false, style: 'card' });
    const r = parseSettings({ eyes: { enabled: true, style: 'popup' } });
    expect(r.settings.eyes).toEqual({ enabled: true, style: 'card' });
    expect(r.problems).toEqual(['eyes.style: "popup" is not one of card, screen, notification']);
  });

  it('reads blocking lists and schedules, skipping bad entries', () => {
    expect(defaultSettings().blocking).toEqual({
      apps: { mode: 'block', blockList: [], allowList: [], schedules: [], session: null },
      sites: { list: [], schedules: [], session: null },
    });
    const r = parseSettings({
      version: 2,
      blocking: {
        apps: {
          mode: 'allow',
          blockList: [
            { path: 'C:\\Games\\Steam.exe', name: 'Steam' },
            { path: 'c:\\games\\steam.exe', name: 'Steam again' },
            { path: 'notepad', name: 'Not a path' },
          ],
          schedules: [
            { id: 'a', days: [5, 1, 1], start: 540, end: 720, enabled: true, targets: 'all' },
            { id: 'b', days: [1], start: 540, end: 540, enabled: true },
            { id: 'c', days: [1], start: 0, end: 1440, enabled: true, targets: ['notepad'] },
          ],
          session: { startedAt: 10, endsAt: 5 },
        },
        sites: {
          list: ['youtube.com', 'YouTube.com', 'not a site'],
          schedules: [
            { id: 'd', days: [1], start: 0, end: 60, enabled: true, targets: ['youtube.com', 'youtube.com'] },
          ],
        },
      },
    });
    expect(r.settings.blocking).toEqual({
      apps: {
        mode: 'allow',
        blockList: [{ path: 'C:\\Games\\Steam.exe', name: 'Steam' }],
        allowList: [],
        schedules: [{ id: 'a', days: [1, 5], start: 540, end: 720, enabled: true, targets: 'all' }],
        session: null,
      },
      sites: {
        list: ['youtube.com'],
        schedules: [{ id: 'd', days: [1], start: 0, end: 60, enabled: true, targets: ['youtube.com'] }],
        session: null,
      },
    });
    expect(r.problems).toEqual([
      'blocking.apps.blockList[1]: not an app, skipped',
      'blocking.apps.blockList[2]: not an app, skipped',
      'blocking.apps.schedules[1]: not a schedule, skipped',
      'blocking.apps.schedules[2]: not a schedule, skipped',
      'blocking.apps.session: not a session, ignored',
      'blocking.sites.list[1]: not a website, skipped',
      'blocking.sites.list[2]: not a website, skipped',
    ]);
  });

  it('gives apps and sites their own copy of version 1 schedules and session', () => {
    const session = { startedAt: 1000, endsAt: 2000 };
    const r = parseSettings({
      version: 1,
      blocking: {
        mode: 'block',
        blockList: [{ path: 'C:\\Games\\Steam.exe', name: 'Steam' }],
        allowList: [],
        schedules: [{ id: 'mornings', days: [1], start: 540, end: 720, enabled: true }],
        sites: ['youtube.com'],
        session: { ...session, scheduleId: null },
      },
    });
    expect(r.problems).toEqual([]);
    expect(r.settings.blocking).toEqual({
      apps: {
        mode: 'block',
        blockList: [{ path: 'C:\\Games\\Steam.exe', name: 'Steam' }],
        allowList: [],
        schedules: [{ id: 'mornings', days: [1], start: 540, end: 720, enabled: true, targets: 'all' }],
        session,
      },
      sites: {
        list: ['youtube.com'],
        schedules: [{ id: 'mornings-sites', days: [1], start: 540, end: 720, enabled: true, targets: 'all' }],
        session,
      },
    });
  });

  it('uses defaults for an empty file', () => {
    expect(parseSettings({})).toEqual({ settings: defaultSettings(), problems: [] });
  });

  it('uses defaults for something that is not an object', () => {
    for (const raw of [null, 3, 'x', []]) {
      const r = parseSettings(raw);
      expect(r.settings).toEqual(defaultSettings());
      expect(r.problems).toHaveLength(1);
    }
  });

  it('replaces only the bad field and keeps the rest', () => {
    const r = parseSettings({ ...full, focus: { ...full.focus, mode: 'sparkle' } });
    expect(r.settings.focus.mode).toBe('blur');
    expect(r.settings.focus.enabled).toBe(true);
    expect(r.settings.onlooker).toEqual(full.onlooker);
    expect(r.problems).toEqual(['focus.mode: "sparkle" is not one of blur, dim']);
  });

  it('skips broken screen entries and keeps good ones', () => {
    const good = { id: 1, label: '', width: 1920, height: 1080 };
    const r = parseSettings({ focus: { exemptDisplays: [good, { id: 'x' }, { ...good, width: -5 }] } });
    expect(r.settings.focus.exemptDisplays).toEqual([good]);
    expect(r.problems).toHaveLength(2);
  });

  it('drops unknown fields on screens', () => {
    const r = parseSettings({ focus: { exemptDisplays: [{ id: 1, label: 'a', width: 1, height: 1, extra: true }] } });
    expect(r.settings.focus.exemptDisplays).toEqual([{ id: 1, label: 'a', width: 1, height: 1 }]);
  });

  it('reports a section of the wrong type', () => {
    const r = parseSettings({ onlooker: 'on' });
    expect(r.settings.onlooker).toEqual(defaultSettings().onlooker);
    expect(r.problems).toEqual(['onlooker: expected an object']);
  });

  it('reads a file from a newer version as far as it can', () => {
    const r = parseSettings({ ...full, version: SETTINGS_VERSION + 1 });
    expect(r.settings.onlooker).toEqual(full.onlooker);
    expect(r.problems[0]).toMatch(/newer/);
  });
});
