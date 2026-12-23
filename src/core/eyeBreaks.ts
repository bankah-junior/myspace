// 20-20-20 eye breaks: after 20 minutes of active screen time, look about 6 metres (20 feet) away for
// 20 seconds. Pure state machine: the caller feeds it time, idle time and whether you're busy.
//
// - working: counts active time. Time with no input doesn't count; 5 minutes away is a rest, so the
//   count starts over.
// - held: a break is due, but a call or a full-screen app is in front. It shows once you're free.
// - resting: the reminder is showing. The 20 seconds only count while you don't touch the mouse or
//   keyboard, so the break is a real one.
// - paused: "in a meeting" — no breaks until the pause ends or you resume.

export const WORK_MS = 20 * 60_000;
export const REST_MS = 20_000;
export const IDLE_RESET_MS = 5 * 60_000;
export const SNOOZE_MS = 5 * 60_000;
export const MEETING_MS = 60 * 60_000;
/** Snoozes in a row before only Skip is offered. */
export const MAX_SNOOZES = 2;

export type Busy = 'call' | 'fullscreen' | null;

export type EyePhase = 'working' | 'held' | 'resting' | 'paused';

export interface EyeState {
  phase: EyePhase;
  /** Active time since the last break. */
  workedMs: number;
  /** Hands-off time still needed to finish the break (resting). */
  restLeftMs: number;
  /** Snoozes in a row since the last break taken or skipped. */
  snoozes: number;
  /** When the meeting pause ends (paused). */
  pausedUntil: number;
  /** Why the break is waiting (held). */
  heldFor: Busy;
}

export interface EyeInput {
  at: number;
  /** Time since the previous step. */
  elapsedMs: number;
  /** Time since the last keyboard or mouse input. */
  idleMs: number;
  busy: Busy;
}

/** Something worth recording or showing. */
export type EyeEvent = 'due' | 'taken' | 'skipped' | 'snoozed' | 'paused' | 'resumed';

export interface EyeStep {
  state: EyeState;
  event: EyeEvent | null;
}

export const initialEyes: EyeState = {
  phase: 'working',
  workedMs: 0,
  restLeftMs: 0,
  snoozes: 0,
  pausedUntil: 0,
  heldFor: null,
};

const working = (snoozes = 0, workedMs = 0): EyeState => ({ ...initialEyes, snoozes, workedMs });
const resting = (s: EyeState): EyeState => ({ ...s, phase: 'resting', restLeftMs: REST_MS, heldFor: null });

export function step(s: EyeState, input: EyeInput): EyeStep {
  const { at, elapsedMs, idleMs, busy } = input;
  switch (s.phase) {
    case 'paused':
      return at >= s.pausedUntil ? { state: working(), event: 'resumed' } : { state: s, event: null };

    case 'working': {
      // Away long enough: that was a rest.
      if (idleMs >= IDLE_RESET_MS) return { state: working(), event: null };
      const active = Math.max(0, elapsedMs - Math.min(idleMs, elapsedMs));
      const workedMs = s.workedMs + active;
      if (workedMs < WORK_MS) return { state: { ...s, workedMs }, event: null };
      if (busy) return { state: { ...s, workedMs, phase: 'held', heldFor: busy }, event: null };
      return { state: resting({ ...s, workedMs }), event: 'due' };
    }

    case 'held':
      if (idleMs >= IDLE_RESET_MS) return { state: working(), event: null };
      if (busy) return { state: busy === s.heldFor ? s : { ...s, heldFor: busy }, event: null };
      return { state: resting(s), event: 'due' };

    case 'resting': {
      // A call started or something went full screen: wait, and start the 20 s again after.
      if (busy) return { state: { ...s, phase: 'held', heldFor: busy, restLeftMs: 0 }, event: null };
      const restLeftMs = s.restLeftMs - Math.min(elapsedMs, idleMs);
      if (restLeftMs <= 0) return { state: working(), event: 'taken' };
      return { state: { ...s, restLeftMs }, event: null };
    }
  }
}

export const canSnooze = (s: EyeState): boolean => s.snoozes < MAX_SNOOZES;

/** Remind again after 5 more minutes of active time. Refused after too many in a row. */
export function snooze(s: EyeState): EyeStep {
  if ((s.phase !== 'resting' && s.phase !== 'held') || !canSnooze(s)) return { state: s, event: null };
  return { state: working(s.snoozes + 1, WORK_MS - SNOOZE_MS), event: 'snoozed' };
}

export function skip(s: EyeState): EyeStep {
  if (s.phase !== 'resting' && s.phase !== 'held') return { state: s, event: null };
  return { state: working(), event: 'skipped' };
}

/** "In a meeting": no breaks for an hour. */
export function pauseForMeeting(s: EyeState, at: number): EyeStep {
  return {
    state: { ...initialEyes, phase: 'paused', pausedUntil: at + MEETING_MS, snoozes: s.snoozes },
    event: 'paused',
  };
}

/** End a meeting pause early. */
export function resume(s: EyeState): EyeStep {
  return s.phase === 'paused' ? { state: working(), event: 'resumed' } : { state: s, event: null };
}

/** Start a break now, from the page or the tray. */
export function breakNow(s: EyeState): EyeStep {
  return s.phase === 'resting' ? { state: s, event: null } : { state: resting(s), event: 'due' };
}

/** Time to the next break, counting active time only. */
export const untilBreakMs = (s: EyeState): number => (s.phase === 'working' ? Math.max(0, WORK_MS - s.workedMs) : 0);
