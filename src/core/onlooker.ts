// Onlooker guard rules (ADR-006): when a second face is seen steadily, hide the screen; when it has
// gone, restore it (automatic mode) or wait for the user (manual mode). Pure logic: no camera, no OS.

export type RestoreMode = 'auto' | 'manual';

export interface OnlookerSettings {
  restore: RestoreMode;
  /** How long two or more faces must be seen before the screen is hidden. */
  triggerMs: number;
  /** In automatic mode, how long fewer than two faces must be seen before the screen comes back. */
  clearMs: number;
  /** A detector can miss a face for a frame or two; gaps this short don't restart the trigger count. */
  graceMs: number;
}

export const DEFAULT_ONLOOKER_SETTINGS: OnlookerSettings = {
  restore: 'auto',
  triggerMs: 1000,
  clearMs: 2000,
  graceMs: 500,
};

export interface OnlookerState {
  alert: boolean;
  /** When two or more faces were first seen in the current run, or null. */
  crowdSince: number | null;
  /** When two or more faces were last seen, or null. */
  lastCrowdAt: number | null;
  /** False after a manual dismiss until the second face has gone: no alert meanwhile. */
  armed: boolean;
}

export interface Sample {
  faces: number;
  /** Milliseconds, from any steadily increasing clock. */
  at: number;
}

export type OnlookerEvent = 'alert' | 'clear' | null;

export interface StepResult {
  state: OnlookerState;
  event: OnlookerEvent;
}

export function initialOnlookerState(): OnlookerState {
  return { alert: false, crowdSince: null, lastCrowdAt: null, armed: true };
}

export function step(
  state: OnlookerState,
  sample: Sample,
  settings: OnlookerSettings = DEFAULT_ONLOOKER_SETTINGS,
): StepResult {
  const crowd = sample.faces >= 2;

  if (state.alert) {
    if (crowd) return { state: { ...state, lastCrowdAt: sample.at }, event: null };
    const quietFor = sample.at - (state.lastCrowdAt ?? sample.at);
    if (settings.restore === 'auto' && quietFor >= settings.clearMs) {
      return { state: initialOnlookerState(), event: 'clear' };
    }
    return { state, event: null };
  }

  if (!crowd) {
    const goneFor = state.lastCrowdAt === null ? Infinity : sample.at - state.lastCrowdAt;
    if (goneFor <= settings.graceMs) return { state, event: null };
    return { state: { ...state, crowdSince: null, armed: true }, event: null };
  }

  if (!state.armed) return { state: { ...state, lastCrowdAt: sample.at }, event: null };

  const crowdSince = state.crowdSince ?? sample.at;
  const next: OnlookerState = { ...state, crowdSince, lastCrowdAt: sample.at };
  if (sample.at - crowdSince >= settings.triggerMs) {
    return { state: { ...next, alert: true }, event: 'alert' };
  }
  return { state: next, event: null };
}

/** The user chose "Show my screen". Don't alert again until the second face has gone. */
export function dismiss(state: OnlookerState): StepResult {
  if (!state.alert) return { state, event: null };
  return { state: { ...initialOnlookerState(), armed: false, lastCrowdAt: state.lastCrowdAt }, event: 'clear' };
}
