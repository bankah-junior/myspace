import { describe, expect, it } from 'vitest';
import { describeDays, formatMinutes, parseMinutes } from './schedules';

describe('schedule labels', () => {
  it('describes days', () => {
    expect(describeDays([1, 2, 3, 4, 5])).toBe('Weekdays');
    expect(describeDays([0, 1, 2, 3, 4, 5, 6])).toBe('Every day');
    expect(describeDays([6, 0])).toBe('Weekends');
    expect(describeDays([0, 3, 1])).toBe('Mon, Wed, Sun');
    expect(describeDays([])).toBe('No days');
  });

  it('formats and reads times', () => {
    expect(formatMinutes(9 * 60 + 5)).toBe('09:05');
    expect(formatMinutes(0)).toBe('00:00');
    expect(parseMinutes('9:30')).toBe(570);
    expect(parseMinutes('24:00')).toBeNull();
    expect(parseMinutes('noon')).toBeNull();
  });
});
