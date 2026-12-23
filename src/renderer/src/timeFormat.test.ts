import { describe, expect, it } from 'vitest';
import type { TimeReport } from '../../shared/ipc';
import { appTotals, dayKey, formatDuration, weekBars, weekOf } from './timeFormat';

const MIN = 60_000;

describe('formatDuration', () => {
  it('shows hours and minutes the short way', () => {
    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(30_000)).toBe('<1m');
    expect(formatDuration(45 * MIN + 59_000)).toBe('45m');
    expect(formatDuration(60 * MIN)).toBe('1h');
    expect(formatDuration(192 * MIN)).toBe('3h 12m');
  });
});

describe('weekOf', () => {
  it('starts on Monday', () => {
    // Wednesday 23 December 2026.
    const week = weekOf(new Date(2026, 11, 23, 15));
    expect(week).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ]);
  });

  it('puts Sunday at the end of its week, across a year boundary', () => {
    const week = weekOf(new Date(2027, 0, 3));
    expect(week[0]).toBe('2026-12-28');
    expect(week[6]).toBe('2027-01-03');
    expect(dayKey(new Date(2027, 0, 3))).toBe('2027-01-03');
  });
});

const report: TimeReport = {
  from: '2026-12-21',
  to: '2026-12-27',
  days: [
    {
      day: '2026-12-21',
      totalMs: 90 * MIN,
      apps: [
        { id: 1, ms: 60 * MIN },
        { id: 2, ms: 30 * MIN },
      ],
    },
    {
      day: '2026-12-22',
      totalMs: 50 * MIN,
      apps: [
        { id: 3, ms: 40 * MIN },
        { id: 2, ms: 10 * MIN },
      ],
    },
  ],
  apps: [
    { id: 1, name: 'Code' },
    { id: 2, name: 'Mail' },
    { id: 3, name: 'Chrome' },
  ],
};

describe('appTotals', () => {
  it('adds up apps over the days asked for, most time first', () => {
    expect(appTotals(report, ['2026-12-21', '2026-12-22'])).toEqual([
      { id: 1, name: 'Code', ms: 60 * MIN },
      { id: 3, name: 'Chrome', ms: 40 * MIN },
      { id: 2, name: 'Mail', ms: 40 * MIN },
    ]);
    expect(appTotals(report, ['2026-12-22']).map((a) => a.name)).toEqual(['Chrome', 'Mail']);
  });
});

describe('weekBars', () => {
  it('splits each day into the top apps and the rest', () => {
    const { top, bars } = weekBars(report, weekOf(new Date(2026, 11, 23)), 2);
    expect(top.map((t) => t.name)).toEqual(['Code', 'Chrome']);
    expect(bars[0]).toEqual({ day: '2026-12-21', totalMs: 90 * MIN, parts: [60 * MIN, 0], other: 30 * MIN });
    expect(bars[1]).toEqual({ day: '2026-12-22', totalMs: 50 * MIN, parts: [0, 40 * MIN], other: 10 * MIN });
    expect(bars[2]).toEqual({ day: '2026-12-23', totalMs: 0, parts: [0, 0], other: 0 });
  });
});
