// State from the main process, kept current in the UI.
import { useCallback, useEffect, useState } from 'react';
import type {
  AppInfo,
  BlockingChange,
  BlockingState,
  BlockKind,
  SessionMinutes,
  SessionTarget,
  EyeBreakAction,
  EyeBreakChange,
  EyeBreakState,
  FocusChange,
  FocusState,
  OnlookerChange,
  OnlookerState,
  Theme,
  TimeChange,
  TimeReport,
  TimeState,
  UpdateAction,
  UpdateChange,
  UpdateState,
} from '../../shared/ipc';
import { dayKey, weekOf } from './timeFormat';

function message(e: unknown): string {
  const text = e instanceof Error ? e.message : String(e);
  // Electron prefixes errors thrown in the main process; the user only needs the reason.
  return text.replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
}

export function useFocus(): {
  focus: FocusState | null;
  setFocus: (change: FocusChange) => void;
  error: string | null;
} {
  const [focus, setState] = useState<FocusState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void window.api.getFocusState().then(setState);
    return window.api.onFocusChanged(setState);
  }, []);

  const setFocus = useCallback((change: FocusChange) => {
    setError(null);
    window.api.setFocus(change).then(setState, (e: unknown) => setError(message(e)));
  }, []);

  return { focus, setFocus, error };
}

export function useOnlooker(): {
  guard: OnlookerState | null;
  setGuard: (change: OnlookerChange) => void;
  preview: () => void;
  error: string | null;
} {
  const [guard, setState] = useState<OnlookerState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void window.api.getOnlookerState().then(setState);
    return window.api.onOnlookerChanged(setState);
  }, []);

  const setGuard = useCallback((change: OnlookerChange) => {
    setError(null);
    window.api.setOnlooker(change).then(setState, (e: unknown) => setError(message(e)));
  }, []);

  const preview = useCallback(() => {
    window.api.previewPrivacyScreen().catch((e: unknown) => setError(message(e)));
  }, []);

  return { guard, setGuard, preview, error };
}

export function useAppInfo(): { info: AppInfo | null; setTheme: (theme: Theme) => void } {
  const [info, setInfo] = useState<AppInfo | null>(null);

  useEffect(() => {
    void window.api.getAppInfo().then(setInfo);
  }, []);

  const setTheme = useCallback((theme: Theme) => {
    void window.api.setTheme(theme).then(setInfo);
  }, []);

  return { info, setTheme };
}

export function useUpdates(): {
  updates: UpdateState | null;
  setUpdates: (change: UpdateChange) => void;
  act: (action: UpdateAction) => void;
  error: string | null;
} {
  const [updates, setState] = useState<UpdateState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void window.api.getUpdates().then(setState);
    return window.api.onUpdatesChanged(setState);
  }, []);

  const setUpdates = useCallback((change: UpdateChange) => {
    setError(null);
    window.api.setUpdates(change).then(setState, (e: unknown) => setError(message(e)));
  }, []);

  const act = useCallback((action: UpdateAction) => {
    setError(null);
    window.api.updatesAction(action).then(setState, (e: unknown) => setError(message(e)));
  }, []);

  return { updates, setUpdates, act, error };
}

export function useTime(): {
  time: TimeState | null;
  setTime: (change: TimeChange) => void;
  error: string | null;
} {
  const [time, setState] = useState<TimeState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void window.api.getTimeState().then(setState);
    return window.api.onTimeChanged(setState);
  }, []);

  const setTime = useCallback((change: TimeChange) => {
    setError(null);
    window.api.setTime(change).then(setState, (e: unknown) => setError(message(e)));
  }, []);

  return { time, setTime, error };
}

const REPORT_REFRESH_MS = 30_000;

export interface WeekReport {
  report: TimeReport;
  /** This week's days, Monday first, as "YYYY-MM-DD". */
  week: string[];
  today: string;
  icons: Record<number, string>;
}

/** This week's time, refreshed every 30 s, when `state` changes (another app), and on demand. */
export function useWeekReport(state: TimeState | null): {
  week: WeekReport | null;
  refresh: () => void;
  clear: () => Promise<void>;
} {
  const [week, setWeek] = useState<WeekReport | null>(null);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const current = state?.current;
  const status = state?.status;
  const enabled = state?.enabled;

  useEffect(() => {
    let cancelled = false;
    const now = new Date();
    const days = weekOf(now);
    const first = days[0] ?? dayKey(now);
    const last = days[days.length - 1] ?? first;
    void (async () => {
      const report = await window.api.getTimeReport(first, last);
      const icons = await window.api.getAppIcons(report.apps.map((a) => a.id));
      if (!cancelled) setWeek({ report, week: days, today: dayKey(now), icons });
    })();
    const timer = setTimeout(refresh, REPORT_REFRESH_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [tick, current, status, enabled, refresh]);

  const clear = useCallback(async () => {
    await window.api.clearTimeHistory();
    refresh();
  }, [refresh]);

  return { week, refresh, clear };
}

export function useEyeBreaks(): {
  eyes: EyeBreakState | null;
  setEyes: (change: EyeBreakChange) => void;
  act: (action: EyeBreakAction) => void;
  error: string | null;
} {
  const [eyes, setState] = useState<EyeBreakState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void window.api.getEyeBreaks().then(setState);
    return window.api.onEyeBreaksChanged(setState);
  }, []);

  const setEyes = useCallback((change: EyeBreakChange) => {
    setError(null);
    window.api.setEyeBreaks(change).then(setState, (e: unknown) => setError(message(e)));
  }, []);

  const act = useCallback((action: EyeBreakAction) => {
    setError(null);
    window.api.eyeBreakAction(action).then(setState, (e: unknown) => setError(message(e)));
  }, []);

  return { eyes, setEyes, act, error };
}

export function useBlocking(): {
  blocking: BlockingState | null;
  setBlocking: (change: BlockingChange) => void;
  start: (target: SessionTarget, minutes: SessionMinutes) => void;
  end: (kind: BlockKind) => void;
  error: string | null;
} {
  const [blocking, setState] = useState<BlockingState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void window.api.getBlocking().then(setState);
    return window.api.onBlockingChanged(setState);
  }, []);

  const run = useCallback((call: () => Promise<BlockingState>) => {
    setError(null);
    call().then(setState, (e: unknown) => setError(message(e)));
  }, []);

  return {
    blocking,
    setBlocking: useCallback((change: BlockingChange) => run(() => window.api.setBlocking(change)), [run]),
    start: useCallback(
      (target: SessionTarget, minutes: SessionMinutes) => run(() => window.api.startSession(target, minutes)),
      [run],
    ),
    end: useCallback((kind: BlockKind) => run(() => window.api.endSession(kind)), [run]),
    error,
  };
}

/** Icons for program files, loaded once each. */
export function usePathIcons(paths: readonly string[]): Record<string, string> {
  const [icons, setIcons] = useState<Record<string, string>>({});
  const key = [...new Set(paths)].sort().join('\n');

  useEffect(() => {
    const wanted = key ? key.split('\n') : [];
    if (!wanted.length) return;
    let live = true;
    void window.api.getPathIcons(wanted).then((got) => {
      if (live) setIcons((old) => ({ ...old, ...got }));
    });
    return () => {
      live = false;
    };
  }, [key]);

  return icons;
}
