// Hover mode: the window under the mouse becomes the sharp one, but only once the pointer has rested
// on it for a moment, so sweeping the mouse across the screen doesn't flash windows sharp one by one.
// Pure logic: no OS calls.

export const HOVER_DWELL_MS = 300;

export interface DwellState {
  /** The window under the pointer, or 0 for none. */
  candidate: number;
  /** When the pointer arrived on it, in ms. */
  since: number;
}

export const initialDwell: DwellState = { candidate: 0, since: 0 };

export interface DwellStep {
  state: DwellState;
  /** True once `candidate` has stayed under the pointer for the whole dwell time. */
  settled: boolean;
}

export function dwell(state: DwellState, candidate: number, now: number, ms = HOVER_DWELL_MS): DwellStep {
  if (candidate !== state.candidate) {
    return { state: { candidate, since: now }, settled: candidate !== 0 && ms <= 0 };
  }
  return { state, settled: candidate !== 0 && now - state.since >= ms };
}
