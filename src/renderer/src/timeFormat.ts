// Turning time tracking reports into what the page shows. Pure: tested in timeFormat.test.ts.
import type { TimeReport } from '../../shared/ipc';

const MINUTE = 60_000;

/** 3h 12m · 45m · 1h · under a minute shows as "<1m"; nothing shows as "0m". */
export function formatDuration(ms: number): string {
  if (ms <= 0) return '0m';
  if (ms < MINUTE) return '<1m';
  const minutes = Math.floor(ms / MINUTE);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** "YYYY-MM-DD" for a local date, as the main process stores days. */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The seven days of the week containing `date`, Monday first. */
export function weekOf(date: Date): string[] {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) =>
    dayKey(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)),
  );
}

/** "Mon", "Tue"… for a "YYYY-MM-DD" key, in the user's language. */
export function shortDay(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y ?? 0, (m ?? 1) - 1, d ?? 1).toLocaleDateString(undefined, { weekday: 'short' });
}

export interface AppTotal {
  id: number;
  name: string;
  ms: number;
}

/** Apps by total time over `days`, most first. */
export function appTotals(report: TimeReport, days: readonly string[]): AppTotal[] {
  const wanted = new Set(days);
  const names = new Map(report.apps.map((a) => [a.id, a.name]));
  const totals = new Map<number, number>();
  for (const day of report.days) {
    if (!wanted.has(day.day)) continue;
    for (const a of day.apps) totals.set(a.id, (totals.get(a.id) ?? 0) + a.ms);
  }
  return [...totals]
    .map(([id, ms]) => ({ id, name: names.get(id) ?? 'Unknown app', ms }))
    .sort((a, b) => b.ms - a.ms || a.name.localeCompare(b.name));
}

export interface WeekBar {
  day: string;
  totalMs: number;
  /** Time for each of the week's top apps, in `top` order, then everything else. */
  parts: number[];
  other: number;
}

/** The week's chart: one bar per day, split into the `count` apps with the most time this week. */
export function weekBars(
  report: TimeReport,
  week: readonly string[],
  count: number,
): { top: AppTotal[]; bars: WeekBar[] } {
  const top = appTotals(report, week).slice(0, count);
  const bars = week.map((day) => {
    const d = report.days.find((x) => x.day === day);
    const parts = top.map((t) => d?.apps.find((a) => a.id === t.id)?.ms ?? 0);
    const totalMs = d?.totalMs ?? 0;
    return { day, totalMs, parts, other: totalMs - parts.reduce((a, b) => a + b, 0) };
  });
  return { top, bars };
}
