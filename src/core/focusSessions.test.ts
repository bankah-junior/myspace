import { describe, expect, it } from 'vitest';
import {
  dueSchedule,
  isBlocked,
  loosens,
  nextScheduleStart,
  scheduleWindow,
  sessionOver,
  startSession,
  type BlockRules,
  type Schedule,
} from './focusSessions';

// Monday 21 December 2026, local time.
const at = (day: number, h: number, m = 0): number => new Date(2026, 11, day, h, m).getTime();
const MON = 21;
const TUE = 22;
const SAT = 26;
const SUN = 27;

const weekdays = (start: number, end: number, id = 'w'): Schedule => ({
  id,
  days: [1, 2, 3, 4, 5],
  start,
  end,
  enabled: true,
});

const rules = (over: Partial<BlockRules> = {}): BlockRules => ({
  mode: 'block',
  blockList: [],
  allowList: [],
  schedules: [],
  sites: [],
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
    const late = { id: 'n', days: [1], start: 22 * 60, end: 2 * 60, enabled: true };
    expect(scheduleWindow(late, at(MON, 23))).toEqual({ start: at(MON, 22), end: at(TUE, 2) });
    expect(scheduleWindow(late, at(TUE, 1))).toEqual({ start: at(MON, 22), end: at(TUE, 2) });
    expect(scheduleWindow(late, at(TUE, 23))).toBeNull();
  });

  it('starts a session that ends with the window, unless ended early', () => {
    const due = dueSchedule([nineToNoon], at(MON, 10), new Map());
    expect(due).toEqual({ startedAt: at(MON, 10), endsAt: at(MON, 12), scheduleId: 'w' });
    expect(dueSchedule([nineToNoon], at(MON, 10), new Map([['w', at(MON, 12)]]))).toBeNull();
    // Ending early only skips that day's window.
    expect(dueSchedule([nineToNoon], at(TUE, 10), new Map([['w', at(MON, 12)]]))).not.toBeNull();
  });

  it('picks the longest of overlapping schedules', () => {
    const due = dueSchedule([nineToNoon, weekdays(10 * 60, 17 * 60, 'long')], at(MON, 11), new Map());
    expect(due?.scheduleId).toBe('long');
  });

  it('finds the next start', () => {
    expect(nextScheduleStart([nineToNoon], at(MON, 8))).toBe(at(MON, 9));
    expect(nextScheduleStart([nineToNoon], at(MON, 9))).toBe(at(TUE, 9));
    expect(nextScheduleStart([nineToNoon], at(SAT, 8))).toBe(at(28, 9));
    expect(nextScheduleStart([], at(SUN, 8))).toBeNull();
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

  it('during a session, allows only stricter changes', () => {
    const before = rules({ blockList: [app('A')], allowList: [app('X')] });
    expect(loosens(before, rules({ blockList: [app('A'), app('B')], allowList: [app('X')] }))).toBe(false);
    expect(loosens(before, rules({ blockList: [], allowList: [app('X')] }))).toBe(true);
    expect(loosens(before, { ...before, mode: 'allow' })).toBe(true);
    expect(loosens(before, { ...before, schedules: [weekdays(0, 60)] })).toBe(true);
    const sites = rules({ sites: ['x.com'] });
    expect(loosens(sites, rules({ sites: ['x.com', 'youtube.com'] }))).toBe(false);
    expect(loosens(sites, rules({ sites: [] }))).toBe(true);
    const allow = rules({ mode: 'allow', allowList: [app('X')] });
    expect(loosens(allow, { ...allow, allowList: [app('X'), app('Y')] })).toBe(true);
  });
});
