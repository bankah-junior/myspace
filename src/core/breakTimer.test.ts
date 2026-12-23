import { describe, expect, it } from 'vitest';
import { initialBreakState, tick } from './breakTimer';

const settings = { workSeconds: 60, idleResetSeconds: 30 };

describe('break timer', () => {
  it('counts active time', () => {
    const r = tick(initialBreakState(), { elapsedSeconds: 10, idleSeconds: 0 }, settings);
    expect(r).toEqual({ state: { activeSeconds: 10 }, breakDue: false });
  });

  it('is due after workSeconds of activity, then starts over', () => {
    let state = initialBreakState();
    let due = false;
    for (let i = 0; i < 6; i++) {
      ({ state, breakDue: due } = tick(state, { elapsedSeconds: 10, idleSeconds: 0 }, settings));
    }
    expect(due).toBe(true);
    expect(state.activeSeconds).toBe(0);
  });

  it('does not count idle time', () => {
    const r = tick({ activeSeconds: 20 }, { elapsedSeconds: 10, idleSeconds: 8 }, settings);
    expect(r.state.activeSeconds).toBe(22);
  });

  it('restarts after a long idle period', () => {
    const r = tick({ activeSeconds: 50 }, { elapsedSeconds: 10, idleSeconds: 30 }, settings);
    expect(r).toEqual({ state: { activeSeconds: 0 }, breakDue: false });
  });
});
