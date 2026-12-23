import { useEffect, useState } from 'react';
import type { FocusState, OverlayMode } from '../../shared/ipc';

const UPCOMING = ['App blocking', 'Time tracking', '20-20-20 eye breaks', 'Website blocking'];

export function App(): React.JSX.Element {
  const [focus, setFocus] = useState<FocusState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void window.api.getFocusState().then(setFocus);
    return window.api.onFocusChanged(setFocus);
  }, []);

  const change = (next: { enabled?: boolean; mode?: OverlayMode }): void => {
    setError(null);
    window.api.setFocus(next).then(setFocus, (e: unknown) => setError(String(e)));
  };

  return (
    <main className="app">
      <header>
        <h1>MySpace</h1>
        <p className="muted">Stay on one thing at a time.</p>
      </header>

      <section className="card">
        <div className="row">
          <div>
            <h2>Focus blur</h2>
            <p className="muted">Blur everything except the window you're using.</p>
          </div>
          <label className="switch">
            <input
              type="checkbox"
              checked={focus?.enabled ?? false}
              disabled={!focus}
              onChange={(e) => change({ enabled: e.target.checked })}
            />
            <span>{focus?.enabled ? 'On' : 'Off'}</span>
          </label>
        </div>

        <fieldset disabled={!focus}>
          <legend>Effect</legend>
          {(['blur', 'dim'] as const).map((mode) => (
            <label key={mode} className="radio">
              <input
                type="radio"
                name="mode"
                checked={focus?.mode === mode}
                disabled={mode === 'blur' && !focus?.blurAvailable}
                onChange={() => change({ mode })}
              />
              {mode === 'blur' ? 'Blur' : 'Dim'}
            </label>
          ))}
        </fieldset>
        {focus && !focus.blurAvailable && (
          <p className="muted">Blur isn't available on this system, so it dims instead.</p>
        )}
        {error && <p className="error">{error}</p>}
      </section>

      <section className="card">
        <h2>Coming next</h2>
        <ul>
          {UPCOMING.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </section>

      <footer className="muted">Platform: {focus?.platform ?? '…'}</footer>
    </main>
  );
}
