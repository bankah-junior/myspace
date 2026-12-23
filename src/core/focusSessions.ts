// Focus sessions and blocking rules (F2, F5). Pure: the main process supplies the clock and the app
// in front. Apps and sites are timed separately: each kind has its own hand-started session and its
// own weekly schedules, and a schedule blocks everything on the list or particular items from it.
import type {
  AppRef,
  AppRules,
  FocusStatus,
  RunningSchedule,
  Schedule,
  Session,
  SessionMinutes,
  SiteRules,
} from '../shared/ipc';

export type { AppRef, AppRules, BlockMode, Schedule, Session, SiteRules } from '../shared/ipc';
export { MINUTES_PER_DAY } from '../shared/ipc';

export function startSession(minutes: SessionMinutes, at: number): Session {
  return { startedAt: at, endsAt: minutes === null ? null : at + minutes * 60_000 };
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

/** The schedules blocking at `at`, leaving out any ended early (`endedEarly`: schedule id → until). */
export function runningSchedules(
  schedules: readonly Schedule[],
  at: number,
  endedEarly: ReadonlyMap<string, number>,
): RunningSchedule[] {
  const out: RunningSchedule[] = [];
  for (const s of schedules) {
    const window = scheduleWindow(s, at);
    if (window && (endedEarly.get(s.id) ?? 0) < window.end) out.push({ id: s.id, endsAt: window.end });
  }
  return out;
}

/** What one kind is blocking at `at`: everything during a session, otherwise what running schedules name. */
export function focusStatus(
  session: Session | null,
  schedules: readonly Schedule[],
  at: number,
  endedEarly: ReadonlyMap<string, number>,
): FocusStatus {
  const live = session && !sessionOver(session, at) ? session : null;
  const running = runningSchedules(schedules, at, endedEarly);
  const byId = new Map(schedules.map((s) => [s.id, s]));
  let blocking: 'all' | string[] = live ? 'all' : [];
  for (const r of running) {
    const targets = byId.get(r.id)?.targets ?? 'all';
    if (blocking === 'all' || targets === 'all') blocking = 'all';
    else for (const t of targets) if (!blocking.includes(t)) blocking.push(t);
  }
  const active = live !== null || running.length > 0;
  let until: number | null = null;
  if (active && !(live && live.endsAt === null)) {
    until = Math.max(live?.endsAt ?? 0, ...running.map((r) => r.endsAt));
  }
  return { session: live, running, active, until, blocking, nextScheduleAt: nextScheduleStart(schedules, at) };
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

/** Whether `path` may not be used while `blocking` is in force ('all', or particular app paths). */
export function isBlocked(
  path: string,
  rules: AppRules,
  ctx: BlockContext,
  blocking: 'all' | readonly string[] = 'all',
): boolean {
  const p = key(path);
  if (p === key(ctx.selfPath)) return false;
  // The Windows shell (taskbar, desktop, File Explorer) is never blocked.
  if (ctx.systemRoot && p === key(ctx.systemRoot).replace(/[\\/]+$/, '') + '\\explorer.exe') return false;
  if (blocking !== 'all') {
    // A schedule for particular apps blocks those apps from the block list, in either mode.
    return blocking.some((b) => key(b) === p) && rules.blockList.some((a) => key(a.path) === p);
  }
  if (rules.mode === 'block') return rules.blockList.some((a) => key(a.path) === p);
  if (rules.allowList.some((a) => key(a.path) === p)) return false;
  const root = ctx.systemRoot ? key(ctx.systemRoot).replace(/[\\/]+$/, '') + '\\' : null;
  return !(root && p.startsWith(root));
}

/** The sites blocked while `blocking` is in force. */
export function blockedSites(rules: SiteRules, blocking: 'all' | readonly string[]): string[] {
  return blocking === 'all' ? [...rules.list] : rules.list.filter((d) => blocking.includes(d));
}

/** Existing schedules must stay as they are; new ones may be added. */
function schedulesLoosen(before: readonly Schedule[], after: readonly Schedule[]): boolean {
  const now = new Map(after.map((s) => [s.id, JSON.stringify(s)]));
  return before.some((s) => now.get(s.id) !== JSON.stringify(s));
}

/** True if going from `before` to `after` makes app blocking less strict. While apps are blocked, only
 * stricter changes are allowed: adding apps to the block list, adding schedules. */
export function loosensApps(before: AppRules, after: AppRules): boolean {
  if (before.mode !== after.mode) return true;
  const paths = (list: AppRef[]): string[] => list.map((a) => key(a.path)).sort();
  const same = (a: AppRef[], b: AppRef[]): boolean => paths(a).join('\n') === paths(b).join('\n');
  if (before.mode === 'block') {
    const now = new Set(paths(after.blockList));
    if (paths(before.blockList).some((p) => !now.has(p))) return true;
    if (!same(before.allowList, after.allowList)) return true;
  } else if (!same(before.allowList, after.allowList) || !same(before.blockList, after.blockList)) {
    return true;
  }
  return schedulesLoosen(before.schedules, after.schedules);
}

/** The same for sites: while sites are blocked, sites and schedules can be added, not removed. */
export function loosensSites(before: SiteRules, after: SiteRules): boolean {
  const now = new Set(after.list);
  return before.list.some((d) => !now.has(d)) || schedulesLoosen(before.schedules, after.schedules);
}
