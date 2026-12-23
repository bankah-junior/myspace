import { describe, expect, it } from 'vitest';
import {
  breakNow,
  canSnooze,
  IDLE_RESET_MS,
  initialEyes,
  MEETING_MS,
  pauseForMeeting,
  resume,
  skip,
  snooze,
  SNOOZE_MS,
  step,
  untilBreakMs,
  WORK_MS,
  type Busy,
  type EyeEvent,
  type EyeState,
} from './eyeBreaks';

const SEC = 1000;

/** Steps one second at a time. `idle(i)` gives the idle time at second i (default: typing). */
function run(
  state: EyeState,
  seconds: number,
  opts: { idle?: (i: number) => number; busy?: Busy; start?: number } = {},
): { state: EyeState; events: EyeEvent[] } {
  const events: EyeEvent[] = [];
  let s = state;
  for (let i = 0; i < seconds; i++) {
    const r = step(s, {
      at: (opts.start ?? 0) + (i + 1) * SEC,
      elapsedMs: SEC,
      idleMs: opts.idle?.(i) ?? 0,
      busy: opts.busy ?? null,
    });
    s = r.state;
    if (r.event) events.push(r.event);
  }
  return { state: s, events };
}

const due = (): EyeState => run(initialEyes, WORK_MS / SEC).state;

describe('working', () => {
  it('is due after 20 minutes of active time', () => {
    const almost = run(initialEyes, WORK_MS / SEC - 1);
    expect(almost.state.phase).toBe('working');
    expect(untilBreakMs(almost.state)).toBe(SEC);
    const r = run(almost.state, 1);
    expect(r.events).toEqual(['due']);
    expect(r.state).toMatchObject({ phase: 'resting', restLeftMs: 20 * SEC });
  });

  it('does not count time without input', () => {
    // Reading: no input for 50 of every 60 seconds.
    const r = run(initialEyes, 60, { idle: (i) => (i % 60 >= 10 ? (i % 60) * SEC : 0) });
    expect(r.state.workedMs).toBe(10 * SEC);
  });

  it('starts over after 5 minutes away', () => {
    const halfway = run(initialEyes, 600).state;
    const r = step(halfway, { at: 0, elapsedMs: SEC, idleMs: IDLE_RESET_MS, busy: null });
    expect(r.state).toEqual(initialEyes);
  });
});

describe('held', () => {
  it('waits for a call to end, then reminds', () => {
    const held = run(initialEyes, WORK_MS / SEC, { busy: 'call' });
    expect(held.state).toMatchObject({ phase: 'held', heldFor: 'call' });
    expect(held.events).toEqual([]);
    const free = run(held.state, 1);
    expect(free.events).toEqual(['due']);
    expect(free.state.phase).toBe('resting');
  });

  it('goes back to waiting if a film goes full screen during the break', () => {
    const r = run(due(), 1, { busy: 'fullscreen' });
    expect(r.state).toMatchObject({ phase: 'held', heldFor: 'fullscreen' });
  });
});

describe('resting', () => {
  it('finishes after 20 hands-off seconds', () => {
    const r = run(due(), 20, { idle: (i) => (i + 1) * SEC });
    expect(r.events).toEqual(['taken']);
    expect(r.state).toEqual(initialEyes);
  });

  it('pauses the countdown while you use the mouse or keyboard', () => {
    const r = run(due(), 30); // typing the whole time
    expect(r.state).toMatchObject({ phase: 'resting', restLeftMs: 20 * SEC });
  });

  it('counts only the hands-off part', () => {
    // Hands off for 10 s, a touch, hands off again.
    const idle = (i: number): number => (i < 10 ? (i + 1) * SEC : i === 10 ? 0 : (i - 10) * SEC);
    const r = run(due(), 15, { idle });
    expect(r.state.restLeftMs).toBe(6 * SEC);
  });
});

describe('snooze and skip', () => {
  it('snoozes for 5 minutes of active time, at most twice in a row', () => {
    let s = due();
    const first = snooze(s);
    expect(first.event).toBe('snoozed');
    expect(untilBreakMs(first.state)).toBe(SNOOZE_MS);
    s = run(first.state, SNOOZE_MS / SEC).state;
    s = snooze(s).state;
    s = run(s, SNOOZE_MS / SEC).state;
    expect(canSnooze(s)).toBe(false);
    expect(snooze(s)).toEqual({ state: s, event: null });
    expect(skip(s)).toEqual({ state: initialEyes, event: 'skipped' });
  });

  it('a break taken clears the snooze count', () => {
    const snoozed = run(snooze(due()).state, SNOOZE_MS / SEC).state;
    expect(snoozed.snoozes).toBe(1);
    const taken = run(snoozed, 20, { idle: (i) => (i + 1) * SEC });
    expect(taken.state.snoozes).toBe(0);
  });

  it('ignores snooze and skip when no break is showing', () => {
    expect(snooze(initialEyes).event).toBeNull();
    expect(skip(initialEyes).event).toBeNull();
  });
});

describe('in a meeting', () => {
  it('pauses breaks for an hour, then starts counting afresh', () => {
    const paused = pauseForMeeting(due(), 0);
    expect(paused.event).toBe('paused');
    expect(paused.state).toMatchObject({ phase: 'paused', pausedUntil: MEETING_MS });
    const during = run(paused.state, 60);
    expect(during.state.phase).toBe('paused');
    const after = step(paused.state, { at: MEETING_MS, elapsedMs: SEC, idleMs: 0, busy: null });
    expect(after).toEqual({ state: initialEyes, event: 'resumed' });
  });

  it('can be ended early', () => {
    expect(resume(pauseForMeeting(initialEyes, 0).state)).toEqual({ state: initialEyes, event: 'resumed' });
    expect(resume(initialEyes).event).toBeNull();
  });
});

describe('break now', () => {
  it('starts a break at once', () => {
    const r = breakNow(run(initialEyes, 60).state);
    expect(r.event).toBe('due');
    expect(r.state.phase).toBe('resting');
  });
});
