import { describe, expect, it } from 'vitest';
import {
  initialTracker,
  stopTracking,
  track,
  type Days,
  type Sample,
  type Session,
  type TrackerState,
} from './timeTracking';

const DAY = 86_400_000;
// Day 0 starts at ms 0, so tests needn't think about time zones.
const days: Days = {
  key: (ms) => `day-${Math.floor(ms / DAY)}`,
  start: (ms) => Math.floor(ms / DAY) * DAY,
};
const rules = { idleMs: 5 * 60_000, maxGapMs: 5000 };
const s = 1000;

type Partial = Pick<Sample, 'at' | 'app'> & Omit<Sample, 'at' | 'app'>;

/** Feeds samples; returns the closed sessions and the final state. */
function run(samples: Partial[], start: TrackerState = initialTracker): { closed: Session[]; state: TrackerState } {
  let state = start;
  const closed: Session[] = [];
  for (const sample of samples) {
    const step = track(state, sample, rules, days);
    state = step.state;
    closed.push(...step.closed);
  }
  return { closed, state };
}

const active = (at: number, app: string | null): Partial => ({
  at,
  app,
  idleSeconds: 0,
  locked: false,
  fullScreen: false,
});

/** One sample a second from `from` to `to` (inclusive), all in `app`. */
const seconds = (from: number, to: number, app: string, extra: Omit<Sample, 'at' | 'app'> | null = null): Partial[] =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ ...active((from + i) * s, app), ...extra }));

describe('track', () => {
  it('extends one session while the same app stays in front', () => {
    const { closed, state } = run(seconds(10, 70, 'code'));
    expect(closed).toEqual([]);
    expect(state.open).toEqual({ app: 'code', day: 'day-0', start: 10 * s, end: 70 * s });
  });

  it('starts a new session when another app comes to the front', () => {
    const { closed, state } = run([...seconds(0, 30, 'code'), ...seconds(31, 40, 'mail')]);
    expect(closed).toEqual([{ app: 'code', day: 'day-0', start: 0, end: 31 * s }]);
    expect(state.open?.app).toBe('mail');
  });

  it('cuts away time back to the last input once the idle limit is reached', () => {
    const typing = seconds(0, 100, 'code');
    // Last input at 100 s; at 400 s five minutes have passed.
    const away = active(400 * s, 'code');
    const { closed, state } = run([...typing, { ...away, idleSeconds: 300 }]);
    expect(closed).toEqual([{ app: 'code', day: 'day-0', start: 0, end: 100 * s }]);
    expect(state.open).toBeNull();
  });

  it('keeps counting below the idle limit', () => {
    const { closed, state } = run([...seconds(0, 10, 'code'), { ...active(11 * s, 'code'), idleSeconds: 299 }]);
    expect(closed).toEqual([]);
    expect(state.open?.end).toBe(11 * s);
  });

  it('never treats a full-screen app as idle', () => {
    const film = seconds(0, 600, 'player', { idleSeconds: 0, locked: false, fullScreen: true }).map((x, i) => ({
      ...x,
      idleSeconds: i,
    }));
    const { closed, state } = run(film);
    expect(closed).toEqual([]);
    expect(state.open).toMatchObject({ start: 0, end: 600 * s });
  });

  it('counts a locked screen as away at once', () => {
    const { closed } = run([...seconds(0, 50, 'code'), { ...active(51 * s, 'code'), locked: true, idleSeconds: 1 }]);
    expect(closed).toEqual([{ app: 'code', day: 'day-0', start: 0, end: 50 * s }]);
  });

  it('starts again when you come back', () => {
    const back = run([
      ...seconds(0, 10, 'code'),
      { ...active(400 * s, 'code'), idleSeconds: 390 },
      active(401 * s, 'code'),
    ]);
    expect(back.state.open).toEqual({ app: 'code', day: 'day-0', start: 401 * s, end: 401 * s });
  });

  it('ends the session at the last sample after a gap (sleep)', () => {
    const { closed, state } = run([...seconds(0, 20, 'code'), active(3600 * s, 'code')]);
    expect(closed).toEqual([{ app: 'code', day: 'day-0', start: 0, end: 20 * s }]);
    expect(state.open).toMatchObject({ start: 3600 * s, end: 3600 * s });
  });

  it('splits a session at midnight', () => {
    const { closed, state } = run(seconds(DAY / s - 3, DAY / s + 2, 'code'));
    expect(closed).toEqual([{ app: 'code', day: 'day-0', start: DAY - 3 * s, end: DAY }]);
    expect(state.open).toEqual({ app: 'code', day: 'day-1', start: DAY, end: DAY + 2 * s });
  });

  it('stops counting when the app in front is unknown', () => {
    const { closed, state } = run([...seconds(0, 5, 'code'), active(6 * s, null)]);
    expect(closed).toEqual([{ app: 'code', day: 'day-0', start: 0, end: 6 * s }]);
    expect(state.open).toBeNull();
  });

  it('never reports empty sessions', () => {
    const { closed } = run([active(0, 'a'), active(0, 'b'), { ...active(0, 'b'), locked: true }]);
    expect(closed).toEqual([]);
  });
});

describe('stopTracking', () => {
  it('closes the open session at its last sample', () => {
    const { state } = run(seconds(0, 9, 'code'));
    expect(stopTracking(state)).toEqual({
      state: initialTracker,
      closed: [{ app: 'code', day: 'day-0', start: 0, end: 9 * s }],
    });
  });
});
