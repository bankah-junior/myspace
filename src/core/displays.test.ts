import { describe, expect, it } from 'vitest';
import { isExempt, sameDisplay, withExemption, type DisplayKey } from './displays';

const laptop: DisplayKey = { id: 1, label: 'Built-in', width: 1920, height: 1080 };
const monitor: DisplayKey = { id: 2, label: 'DELL P2419H', width: 1366, height: 768 };

describe('sameDisplay', () => {
  it('matches by id', () => {
    expect(sameDisplay(monitor, { ...monitor, label: 'renamed' })).toBe(true);
  });

  it('matches a reconnected screen with a new id by name and resolution', () => {
    expect(sameDisplay(monitor, { ...monitor, id: 99 })).toBe(true);
  });

  it('does not match a new id with a different resolution', () => {
    expect(sameDisplay(monitor, { ...monitor, id: 99, width: 1920 })).toBe(false);
  });

  it('does not match on resolution alone when the name is empty', () => {
    const a = { id: 3, label: '', width: 1920, height: 1080 };
    expect(sameDisplay(a, { ...a, id: 4 })).toBe(false);
  });
});

describe('exemptions', () => {
  it('starts with no screen exempt', () => {
    expect(isExempt(laptop, [])).toBe(false);
  });

  it('adds and removes a screen', () => {
    const on = withExemption([], monitor, true);
    expect(isExempt(monitor, on)).toBe(true);
    expect(isExempt(laptop, on)).toBe(false);
    expect(withExemption(on, monitor, false)).toEqual([]);
  });

  it('does not add the same screen twice', () => {
    const twice = withExemption(withExemption([], monitor, true), monitor, true);
    expect(twice).toHaveLength(1);
  });

  it('keeps only the key fields', () => {
    const extra = { ...monitor, primary: true } as DisplayKey;
    expect(withExemption([], extra, true)).toEqual([monitor]);
  });
});
