// Labels for schedules, shared by the page and the tray.
import { MINUTES_PER_DAY } from './ipc';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Monday first, as people read a week. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export const dayName = (day: number): string => DAY_NAMES[day] ?? '';

/** "Every day", "Weekdays", "Weekends" or "Mon, Wed, Fri". */
export function describeDays(days: readonly number[]): string {
  const set = new Set(days);
  const ordered = WEEK_ORDER.filter((d) => set.has(d));
  const joined = [...set].sort((a, b) => a - b).join();
  if (joined === '0,1,2,3,4,5,6') return 'Every day';
  if (joined === '1,2,3,4,5') return 'Weekdays';
  if (joined === '0,6') return 'Weekends';
  if (!ordered.length) return 'No days';
  return ordered.map(dayName).join(', ');
}

/** "09:30" from minutes after midnight. */
export function formatMinutes(minutes: number): string {
  const m = ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Minutes after midnight from "09:30", or null. */
export function parseMinutes(text: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}
