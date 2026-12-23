import { describe, expect, it } from 'vitest';
import {
  blockedSites,
  focusStatus,
  isBlocked,
  loosensApps,
  loosensSites,
  nextScheduleStart,
  runningSchedules,
  scheduleWindow,
  sessionOver,
  startSession,
  type AppRules,
  type Schedule,
} from './focusSessions';

// Monday 21 December 2026, local time.
const at = (day: number, h: number, m = 0): number => new Date(2026, 11, day, h, m).getTime();
const MON = 21;
const TUE = 22;
const SAT = 26;
const SUN = 27;

const weekdays = (start: number, end: number, id = 'w', targets: Schedule['targets'] = 'all'): Schedule => ({
  id,
  days: [1, 2, 3, 4, 5],
  start,
  end,
  enabled: true,
  targets,
});

const rules = (over: Partial<AppRules> = {}): AppRules => ({
  mode: 'block',
  blockList: [],
  allowList: [],
  schedules: [],
  ...over,
});
const app = (path: string) => ({ path, name: path });
const ctx = { selfPath: 'C:\\Apps\\MySpace\\MySpace.exe', systemRoot: 'C:\\Windows' };

describe('sessions', () => {
  it('ends after its length, or never when open-ended', () => {
    const s = startSession(25, 1000);
    expect(sessionOver(s, 1000 + 25 * 60_000 - 1)).toBe(false);
    expect(sessionOver(s, 1000 + 25 * 60_000)).toBe(true);
    expect(sessionOver(startSession(null, 0), Number.MAX_SAFE_INTEGER)).toBe(false);
  });
});

describe('schedules', () => {
  const nineToNoon = weekdays(9 * 60, 12 * 60);

  it('covers its window on its days only', () => {
    expect(scheduleWindow(nineToNoon, at(MON, 8, 59))).toBeNull();
    expect(scheduleWindow(nineToNoon, at(MON, 9))).toEqual({ start: at(MON, 9), end: at(MON, 12) });
    expect(scheduleWindow(nineToNoon, at(MON, 12))).toBeNull();
    expect(scheduleWindow(nineToNoon, at(SAT, 10))).toBeNull();
    expect(scheduleWindow({ ...nineToNoon, enabled: false }, at(MON, 10))).toBeNull();
  });

  it('runs past midnight when it ends before it starts', () => {
    const late: Schedule = { id: 'n', days: [1], start: 22 * 60, end: 2 * 60, enabled: true, targets: 'all' };
    expect(scheduleWindow(late, at(MON, 23))).toEqual({ start: at(MON, 22), end: at(TUE, 2) });
    expect(scheduleWindow(late, at(TUE, 1))).toEqual({ start: at(MON, 22), end: at(TUE, 2) });
    expect(scheduleWindow(late, at(TUE, 23))).toBeNull();
  });

  it('covers a whole day from midnight to midnight', () => {
    const allDay = weekdays(0, 24 * 60);
    expect(scheduleWindow(allDay, at(MON, 0))).toEqual({ start: at(MON, 0), end: at(TUE, 0) });
    expect(scheduleWindow(allDay, at(MON, 23, 59))).not.toBeNull();
    expect(scheduleWindow(allDay, at(SAT, 12))).toBeNull();
  });

  it('runs until the window ends, unless ended early that day', () => {
    expect(runningSchedules([nineToNoon], at(MON, 10), new Map())).toEqual([{ id: 'w', endsAt: at(MON, 12) }]);
    expect(runningSchedules([nineToNoon], at(MON, 10), new Map([['w', at(MON, 12)]]))).toEqual([]);
    expect(runningSchedules([nineToNoon], at(TUE, 10), new Map([['w', at(MON, 12)]]))).toHaveLength(1);
  });

  it('finds the next start', () => {
    expect(nextScheduleStart([nineToNoon], at(MON, 8))).toBe(at(MON, 9));
    expect(nextScheduleStart([nineToNoon], at(MON, 9))).toBe(at(TUE, 9));
    expect(nextScheduleStart([nineToNoon], at(SAT, 8))).toBe(at(28, 9));
    expect(nextScheduleStart([], at(SUN, 8))).toBeNull();
  });
});

describe('focus status', () => {
  const none = new Map<string, number>();

  it('blocks everything during a hand-started session, until it ends', () => {
    const st = focusStatus(startSession(50, at(MON, 8)), [], at(MON, 8, 10), none);
    expect(st).toMatchObject({ active: true, blocking: 'all', until: at(MON, 8, 50) });
    expect(focusStatus(startSession(null, at(MON, 8)), [], at(MON, 9), none).until).toBeNull();
    expect(focusStatus(startSession(25, at(MON, 8)), [], at(MON, 9), none).active).toBe(false);
  });

  it('blocks only the apps a schedule names, joined across schedules', () => {
    const steam = weekdays(9 * 60, 17 * 60, 'a', ['C:\\Games\\Steam.exe']);
    const chat = weekdays(9 * 60, 12 * 60, 'b', ['C:\\Chat\\Chat.exe', 'C:\\Games\\Steam.exe']);
    const st = focusStatus(null, [steam, chat], at(MON, 10), none);
    expect(st.blocking).toEqual(['C:\\Games\\Steam.exe', 'C:\\Chat\\Chat.exe']);
    expect(st.until).toBe(at(MON, 17));
    expect(focusStatus(null, [steam, chat], at(MON, 13), none).blocking).toEqual(['C:\\Games\\Steam.exe']);
  });

  it("an 'all' schedule or a session covers everything", () => {
    const some = weekdays(9 * 60, 17 * 60, 'a', ['x.com']);
    expect(focusStatus(null, [some, weekdays(9 * 60, 10 * 60, 'b')], at(MON, 9, 30), none).blocking).toBe('all');
    expect(focusStatus(startSession(25, at(MON, 9)), [some], at(MON, 9, 5), none).blocking).toBe('all');
    expect(focusStatus(null, [some], at(SAT, 10), none)).toMatchObject({ active: false, blocking: [] });
  });

  it('picks the listed sites in force', () => {
    const r = { list: ['x.com', 'youtube.com'], schedules: [] };
    expect(blockedSites(r, 'all')).toEqual(['x.com', 'youtube.com']);
    expect(blockedSites(r, ['youtube.com', 'gone.com'])).toEqual(['youtube.com']);
  });
});

describe('blocking', () => {
  it('blocks listed apps in block-list mode, ignoring case', () => {
    const r = rules({ blockList: [app('C:\\Games\\Steam.exe')] });
    expect(isBlocked('c:\\games\\steam.EXE', r, ctx)).toBe(true);
    expect(isBlocked('C:\\Code\\Code.exe', r, ctx)).toBe(false);
  });

  it('in allow-list mode, blocks all but allowed apps, Windows itself and MySpace', () => {
    const r = rules({ mode: 'allow', allowList: [app('C:\\Code\\Code.exe')] });
    expect(isBlocked('C:\\Code\\Code.exe', r, ctx)).toBe(false);
    expect(isBlocked('C:\\Windows\\explorer.exe', r, ctx)).toBe(false);
    expect(isBlocked('C:\\Apps\\MySpace\\MySpace.exe', r, ctx)).toBe(false);
    expect(isBlocked('C:\\Games\\Steam.exe', r, ctx)).toBe(true);
    // Not fooled by a folder that only starts like the Windows folder.
    expect(isBlocked('C:\\WindowsApps\\x.exe', r, ctx)).toBe(true);
  });

  it('never blocks MySpace or the Windows shell, even when listed', () => {
    expect(isBlocked(ctx.selfPath, rules({ blockList: [app(ctx.selfPath)] }), ctx)).toBe(false);
    const shell = 'C:\\Windows\\explorer.exe';
    expect(isBlocked(shell, rules({ blockList: [app(shell)] }), ctx)).toBe(false);
  });

  it('blocks only named apps from the block list when a schedule names some', () => {
    const r = rules({ blockList: [app('C:\\Games\\Steam.exe'), app('C:\\Chat\\Chat.exe')] });
    expect(isBlocked('C:\\Games\\Steam.exe', r, ctx, ['c:\\games\\steam.exe'])).toBe(true);
    expect(isBlocked('C:\\Chat\\Chat.exe', r, ctx, ['C:\\Games\\Steam.exe'])).toBe(false);
    // Taken off the list: no longer blocked, even if a schedule still names it.
    expect(isBlocked('C:\\Old\\Old.exe', r, ctx, ['C:\\Old\\Old.exe'])).toBe(false);
  });

  it('while blocking, allows only stricter changes', () => {
    const before = rules({ blockList: [app('A')], allowList: [app('X')], schedules: [weekdays(0, 60)] });
    expect(loosensApps(before, { ...before, blockList: [app('A'), app('B')] })).toBe(false);
    expect(loosensApps(before, { ...before, blockList: [] })).toBe(true);
    expect(loosensApps(before, { ...before, mode: 'allow' })).toBe(true);
    expect(loosensApps(before, { ...before, schedules: [] })).toBe(true);
    expect(loosensApps(before, { ...before, schedules: [{ ...weekdays(0, 60), end: 30 }] })).toBe(true);
    expect(loosensApps(before, { ...before, schedules: [weekdays(0, 60), weekdays(0, 90, 'new')] })).toBe(false);
    const allow = rules({ mode: 'allow', allowList: [app('X')] });
    expect(loosensApps(allow, { ...allow, allowList: [app('X'), app('Y')] })).toBe(true);
    const sites = { list: ['x.com'], schedules: [] };
    expect(loosensSites(sites, { list: ['x.com', 'youtube.com'], schedules: [] })).toBe(false);
    expect(loosensSites(sites, { list: [], schedules: [] })).toBe(true);
  });
});
