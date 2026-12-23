import { describe, expect, it } from 'vitest';
import { dwell, HOVER_DWELL_MS, initialDwell, type DwellState } from './hoverDwell';

/** Feeds one window id per 100 ms poll and returns the polls (by index) at which it settled. */
function run(ids: number[]): number[] {
  let state: DwellState = initialDwell;
  const settled: number[] = [];
  ids.forEach((id, i) => {
    const step = dwell(state, id, 1000 + i * 100);
    state = step.state;
    if (step.settled) settled.push(i);
  });
  return settled;
}

describe('dwell', () => {
  it('settles once the pointer has rested for the dwell time', () => {
    expect(HOVER_DWELL_MS).toBe(300);
    // Arrives at poll 0; 300 ms later is poll 3.
    expect(run([5, 5, 5, 5, 5])).toEqual([3, 4]);
  });

  it('does not settle while the pointer sweeps across windows', () => {
    expect(run([1, 2, 3, 4, 5, 6])).toEqual([]);
  });

  it('starts the wait again when the pointer moves to another window', () => {
    expect(run([1, 1, 2, 2, 2, 2])).toEqual([5]);
  });

  it('starts the wait again after briefly leaving and coming back', () => {
    expect(run([1, 1, 2, 1, 1, 1, 1])).toEqual([6]);
  });

  it('never settles on "no window"', () => {
    expect(run([0, 0, 0, 0, 0])).toEqual([]);
  });
});
