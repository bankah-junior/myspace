// 20-20-20 rule: after 20 minutes of active use, look 20 feet away for 20 seconds.
// Pure state machine: the caller feeds it elapsed time and idle time; it says when a break is due.

export interface BreakSettings {
  /** Active seconds before a break is due. */
  workSeconds: number;
  /** Idle seconds after which the user is treated as already resting, and the count restarts. */
  idleResetSeconds: number;
}

export const DEFAULT_BREAK_SETTINGS: BreakSettings = {
  workSeconds: 20 * 60,
  idleResetSeconds: 5 * 60,
};

export interface BreakTimerState {
  activeSeconds: number;
}

export interface TickInput {
  /** Seconds since the last tick. */
  elapsedSeconds: number;
  /** Seconds since the last keyboard or mouse input. */
  idleSeconds: number;
}

export interface TickResult {
  state: BreakTimerState;
  breakDue: boolean;
}

export function initialBreakState(): BreakTimerState {
  return { activeSeconds: 0 };
}

export function tick(
  state: BreakTimerState,
  input: TickInput,
  settings: BreakSettings = DEFAULT_BREAK_SETTINGS,
): TickResult {
  if (input.idleSeconds >= settings.idleResetSeconds) {
    return { state: initialBreakState(), breakDue: false };
  }
  // Time spent idle (but less than the reset threshold) doesn't count as screen time.
  const active = Math.max(0, input.elapsedSeconds - Math.min(input.idleSeconds, input.elapsedSeconds));
  const activeSeconds = state.activeSeconds + active;
  if (activeSeconds >= settings.workSeconds) {
    return { state: initialBreakState(), breakDue: true };
  }
  return { state: { activeSeconds }, breakDue: false };
}
