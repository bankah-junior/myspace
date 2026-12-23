import { useEffect, useState } from 'react';
import type { CameraStatus, OnlookerChange, OnlookerState } from '../../shared/ipc';

const CAMERA_TEXT: Record<CameraStatus, string> = {
  off: 'Camera off',
  starting: 'Starting the camera…',
  watching: 'Watching',
  'no-camera': 'No camera found',
  denied:
    'Camera access is blocked. Allow desktop apps to use the camera in Windows Settings › Privacy & security › Camera.',
  busy: 'The camera is being used by another app.',
  error: "The camera couldn't start.",
};

export function OnlookerCard(): React.JSX.Element {
  const [state, setState] = useState<OnlookerState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void window.api.getOnlookerState().then(setState);
    return window.api.onOnlookerChanged(setState);
  }, []);

  const change = (next: OnlookerChange): void => {
    setError(null);
    window.api.setOnlooker(next).then(setState, (e: unknown) => setError(String(e)));
  };

  const problem = state && ['no-camera', 'denied', 'busy', 'error'].includes(state.camera);

  return (
    <section className="card">
      <div className="row">
        <div>
          <h2>Onlooker guard</h2>
          <p className="muted">Hide every screen when someone else appears in your camera.</p>
        </div>
        <label className="switch">
          <input
            type="checkbox"
            checked={state?.enabled ?? false}
            disabled={!state}
            onChange={(e) => change({ enabled: e.target.checked })}
          />
          <span>{state?.enabled ? 'On' : 'Off'}</span>
        </label>
      </div>

      {state?.enabled && (
        <p className={problem ? 'error' : 'muted'}>
          {CAMERA_TEXT[state.camera]}
          {state.camera === 'watching' &&
            state.faces !== null &&
            ` · ${state.faces} face${state.faces === 1 ? '' : 's'} in view`}
          {state.alert && ' · Screens hidden'}
        </p>
      )}

      <fieldset disabled={!state}>
        <legend>Bring the screen back</legend>
        <label className="radio">
          <input
            type="radio"
            name="restore"
            checked={state?.restore === 'auto'}
            onChange={() => change({ restore: 'auto' })}
          />
          Automatically when they leave
        </label>
        <label className="radio">
          <input
            type="radio"
            name="restore"
            checked={state?.restore === 'manual'}
            onChange={() => change({ restore: 'manual' })}
          />
          Only when I choose
        </label>
      </fieldset>

      <fieldset disabled={!state}>
        <legend>Show the message on</legend>
        <label className="radio">
          <input
            type="radio"
            name="placement"
            checked={state?.cardPlacement === 'all'}
            onChange={() => change({ cardPlacement: 'all' })}
          />
          Every screen
        </label>
        <label className="radio">
          <input
            type="radio"
            name="placement"
            checked={state?.cardPlacement === 'main'}
            onChange={() => change({ cardPlacement: 'main' })}
          />
          Main screen only
        </label>
      </fieldset>

      <p className="muted small">
        The camera light stays on while this runs. Video is checked on this computer and never saved or sent. Settings
        reset when MySpace restarts.
      </p>
      {error && <p className="error">{error}</p>}
    </section>
  );
}
