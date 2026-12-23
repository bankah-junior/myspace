// Focus sessions and app blocking rules (F2). Pure: the main process supplies the clock and the app
// in front. A session is started by hand (for a set time or until ended) or by a weekly schedule.
import type { AppRef, BlockRules, Schedule, Session, SessionMinutes } from '../shared/ipc';

export type { AppRef, BlockMode, BlockRules, Schedule, Session } from '../shared/ipc';
export { MINUTES_PER_DAY } from '../shared/ipc';

export function startSession(minutes: SessionMinutes, at: number): Session {
  return { startedAt: at, endsAt: minutes === null ? null : at + minutes * 60_000, scheduleId: null };
}

export function sessionOver(session: Session, at: number): boolean {
  return session.endsAt !== null && at >= session.endsAt;
}

/** Local midnight `dayOffset` days from `at`'s day, plus `minutes`. Handles DST via Date. */
function localTime(at: number, dayOffset: number, minutes: number): number {
  const d = new Date(at);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + dayOffset, 0, minutes).getTime();
}

/** The occurrence of `schedule` that covers `at`, or null. */
export function scheduleWindow(schedule: Schedule, at: number): { start: number; end: number } | null {
  if (!schedule.enabled || schedule.start === schedule.end) return null;
  const now = new Date(at);
  const day = now.getDay();
  const minute = now.getHours() * 60 + now.getMinutes();
  const overnight = schedule.end < schedule.start;

  if (schedule.days.includes(day) && minute >= schedule.start && (overnight || minute < schedule.end)) {
    return { start: localTime(at, 0, schedule.start), end: localTime(at, overnight ? 1 : 0, schedule.end) };
  }
  // Started yesterday, still running past midnight.
  if (overnight && schedule.days.includes((day + 6) % 7) && minute < schedule.end) {
    return { start: localTime(at, -1, schedule.start), end: localTime(at, 0, schedule.end) };
  }
  return null;
}

/** A schedule session that should be running at `at`, unless ended early (`endedEarly`: schedule id → until). */
export function dueSchedule(
  schedules: readonly Schedule[],
  at: number,
  endedEarly: ReadonlyMap<string, number>,
): Session | null {
  let best: Session | null = null;
  for (const s of schedules) {
    const window = scheduleWindow(s, at);
    if (!window || (endedEarly.get(s.id) ?? 0) >= window.end) continue;
    // Of overlapping schedules, the one that runs longest.
    if (!best || (best.endsAt ?? 0) < window.end) best = { startedAt: at, endsAt: window.end, scheduleId: s.id };
  }
  return best;
}

/** The next time a schedule starts after `at`, within a week, or null. */
export function nextScheduleStart(schedules: readonly Schedule[], at: number): number | null {
  let next: number | null = null;
  for (const s of schedules) {
    if (!s.enabled || s.start === s.end) continue;
    for (let offset = 0; offset <= 7; offset++) {
      const start = localTime(at, offset, s.start);
      if (start > at && s.days.includes(new Date(start).getDay())) {
        if (next === null || start < next) next = start;
        break;
      }
    }
  }
  return next;
}

const key = (path: string): string => path.toLowerCase();

export interface BlockContext {
  /** MySpace's own program file: never blocked. */
  selfPath: string;
  /** The Windows folder (C:\Windows): in allow-list mode, Windows' own parts are let through. */
  systemRoot: string | null;
}

/** Whether `path` may not be used during a session under `rules`. */
export function isBlocked(path: string, rules: BlockRules, ctx: BlockContext): boolean {
  const p = key(path);
  if (p === key(ctx.selfPath)) return false;
  // The Windows shell (taskbar, desktop, File Explorer) is never blocked.
  if (ctx.systemRoot && p === key(ctx.systemRoot).replace(/[\\/]+$/, '') + '\\explorer.exe') return false;
  if (rules.mode === 'block') return rules.blockList.some((a) => key(a.path) === p);
  if (rules.allowList.some((a) => key(a.path) === p)) return false;
  const root = ctx.systemRoot ? key(ctx.systemRoot).replace(/[\\/]+$/, '') + '\\' : null;
  return !(root && p.startsWith(root));
}

/** True if going from `before` to `after` makes blocking less strict. During a session, only stricter
 * changes are allowed: adding to the block list. */
export function loosens(before: BlockRules, after: BlockRules): boolean {
  if (before.mode !== after.mode) return true;
  const paths = (list: AppRef[]): string[] => list.map((a) => key(a.path)).sort();
  const same = (a: AppRef[], b: AppRef[]): boolean => paths(a).join('\n') === paths(b).join('\n');
  if (before.mode === 'block') {
    const now = new Set(paths(after.blockList));
    if (paths(before.blockList).some((p) => !now.has(p))) return true;
    if (!same(before.allowList, after.allowList)) return true;
  } else {
    if (!same(before.allowList, after.allowList) || !same(before.blockList, after.blockList)) return true;
  }
  const sites = new Set(after.sites);
  if (before.sites.some((d) => !sites.has(d))) return true;
  return JSON.stringify(before.schedules) !== JSON.stringify(after.schedules);
}
