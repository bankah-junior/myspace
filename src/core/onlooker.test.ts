import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ONLOOKER_SETTINGS,
  dismiss,
  initialOnlookerState,
  step,
  type OnlookerEvent,
  type OnlookerSettings,
  type OnlookerState,
} from './onlooker';

const auto: OnlookerSettings = { ...DEFAULT_ONLOOKER_SETTINGS, restore: 'auto' };
const manual: OnlookerSettings = { ...DEFAULT_ONLOOKER_SETTINGS, restore: 'manual' };

/** Feeds samples every 250 ms (about what the detector sends) and collects events. */
function run(
  faces: number[],
  settings = auto,
  start: OnlookerState = initialOnlookerState(),
  t0 = 0,
): { state: OnlookerState; events: OnlookerEvent[]; at: number } {
  let state = start;
  const events: OnlookerEvent[] = [];
  let at = t0;
  for (const f of faces) {
    const r = step(state, { faces: f, at }, settings);
    state = r.state;
    if (r.event) events.push(r.event);
    at += 250;
  }
  return { state, events, at };
}

describe('onlooker guard', () => {
  it('never alerts for one face', () => {
    expect(run(Array(40).fill(1)).events).toEqual([]);
  });

  it('alerts after two faces for 1 second', () => {
    const r = run([2, 2, 2, 2, 2]); // 0, 250, 500, 750, 1000 ms
    expect(r.events).toEqual(['alert']);
    expect(r.state.alert).toBe(true);
  });

  it('ignores a second face seen only briefly', () => {
    expect(run([2, 2, 1, 1, 1, 1, 2, 2, 1, 1, 1, 1]).events).toEqual([]);
  });

  it('tolerates one missed frame while counting up', () => {
    expect(run([2, 2, 1, 2, 2]).events).toEqual(['alert']);
  });

  it('restores automatically 2 seconds after the second face goes', () => {
    const r = run([2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(r.events).toEqual(['alert', 'clear']);
    expect(r.state.alert).toBe(false);
  });

  it('stays hidden in manual mode after the second face goes', () => {
    const r = run([2, 2, 2, 2, 2, ...Array(20).fill(1)], manual);
    expect(r.events).toEqual(['alert']);
    expect(r.state.alert).toBe(true);
  });

  it('does not re-alert after a dismiss while the second face is still there', () => {
    const alerted = run([2, 2, 2, 2, 2], manual);
    const dismissed = dismiss(alerted.state);
    expect(dismissed.event).toBe('clear');
    const after = run(Array(12).fill(2), manual, dismissed.state, alerted.at);
    expect(after.events).toEqual([]);
  });

  it('alerts again once the second face has left and come back', () => {
    const alerted = run([2, 2, 2, 2, 2], manual);
    const dismissed = dismiss(alerted.state);
    const after = run([2, 2, 1, 1, 1, 1, 2, 2, 2, 2, 2], manual, dismissed.state, alerted.at);
    expect(after.events).toEqual(['alert']);
  });

  it('dismiss does nothing when there is no alert', () => {
    expect(dismiss(initialOnlookerState()).event).toBeNull();
  });
});
