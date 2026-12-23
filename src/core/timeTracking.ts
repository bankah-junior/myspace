// Time tracking: turns once-a-second samples of "which app is in front" into sessions of time spent.
// Pure logic: no OS calls, no clock, no storage.
//
// - Consecutive samples of the same app extend one session.
// - Away time isn't counted: once there's been no input for the idle limit, the session is cut back
//   to the last input, so the minutes spent waiting for the limit don't count either. A locked
//   screen counts as away at once. A full-screen app (a film, a presentation) is never idle.
// - A gap in the samples (the computer slept, the app hung) ends the session at the last sample.
// - A session never crosses midnight, so each one belongs to exactly one day.

import type { IdleMinutes } from '../shared/ipc';

export interface Sample {
  /** When the sample was taken, in ms. */
  at: number;
  /** The app in front (its program path), or null if unknown. */
  app: string | null;
  /** Seconds since the last keyboard or mouse input. */
  idleSeconds: number;
  locked: boolean;
  fullScreen: boolean;
}

export interface Session {
  app: string;
  /** The local day it belongs to, "YYYY-MM-DD". */
  day: string;
  start: number;
  end: number;
}

export interface TrackerState {
  /** The session still being extended, or null. */
  open: Session | null;
  /** The previous sample's time, or 0 before the first. */
  lastAt: number;
}

export interface TrackerRules {
  idleMs: number;
  /** Samples further apart than this mean the tracker wasn't running in between. */
  maxGapMs: number;
}

/** How time maps to days. Local time in the app; fixed in tests. */
export interface Days {
  key(ms: number): string;
  /** When the day containing `ms` began. */
  start(ms: number): number;
}

export const IDLE_MINUTES: readonly IdleMinutes[] = [2, 5, 10, 15];
export const DEFAULT_IDLE_MINUTES: IdleMinutes = 5;
export const SAMPLE_MS = 1000;
export const MAX_GAP_MS = 5000;

export const initialTracker: TrackerState = { open: null, lastAt: 0 };

export interface TrackStep {
  state: TrackerState;
  /** Sessions finished by this sample, ready to save. Never empty ones. */
  closed: Session[];
}

const pad = (n: number): string => String(n).padStart(2, '0');

export const localDays: Days = {
  key(ms) {
    const d = new Date(ms);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  },
  start(ms) {
    const d = new Date(ms);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  },
};

function finish(session: Session | null, end: number, closed: Session[]): void {
  if (!session) return;
  const done = { ...session, end: Math.max(session.start, Math.min(session.end, end)) };
  if (done.end > done.start) closed.push(done);
}

export function track(state: TrackerState, sample: Sample, rules: TrackerRules, days: Days = localDays): TrackStep {
  const closed: Session[] = [];
  let open = state.open;
  const { at } = sample;

  // The tracker wasn't running in between: what was open ended at the last sample.
  if (open && state.lastAt && at - state.lastAt > rules.maxGapMs) {
    finish(open, state.lastAt, closed);
    open = null;
  }

  const away = sample.locked || (!sample.fullScreen && sample.idleSeconds * 1000 >= rules.idleMs);
  if (away || !sample.app) {
    // Cut back to the last input: the wait for the idle limit wasn't work either.
    if (away) finish(open, at - sample.idleSeconds * 1000, closed);
    else if (open) finish({ ...open, end: at }, at, closed);
    return { state: { open: null, lastAt: at }, closed };
  }

  if (open && open.app === sample.app) {
    if (open.day === days.key(at)) {
      return { state: { open: { ...open, end: at }, lastAt: at }, closed };
    }
    // Past midnight: end yesterday's session at midnight and carry on in a new one.
    const midnight = days.start(at);
    finish({ ...open, end: midnight }, midnight, closed);
    return { state: { open: { app: sample.app, day: days.key(at), start: midnight, end: at }, lastAt: at }, closed };
  }

  // Another app: the old one counts up to now.
  if (open) finish({ ...open, end: at }, at, closed);
  return { state: { open: { app: sample.app, day: days.key(at), start: at, end: at }, lastAt: at }, closed };
}

/** Ends the open session now (tracking turned off, the app quitting). */
export function stopTracking(state: TrackerState): TrackStep {
  const closed: Session[] = [];
  finish(state.open, state.open?.end ?? 0, closed);
  return { state: initialTracker, closed };
}
