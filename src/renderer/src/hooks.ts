// State from the main process, kept current in the UI.
import { useCallback, useEffect, useState } from 'react';
import type { AppInfo, FocusChange, FocusState, OnlookerChange, OnlookerState, Theme } from '../../shared/ipc';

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
