// The opt-in update check: the one-time question, and the Updates panel in Settings.
import type { UpdateState } from '../../../shared/ipc';
import type { useUpdates } from '../hooks';
import { Switch } from './controls';
import { Icon } from './Icon';
import { ErrorNote } from './PageHeader';

type Props = ReturnType<typeof useUpdates>;

/** Asked once, on any page, until answered. Saying "Not now" leaves checking off. */
export function UpdateQuestion({ updates, setUpdates }: Props): React.JSX.Element | null {
  if (!updates || updates.asked) return null;
  return (
    <section className="session-banner is-live update-question" aria-label="Update check">
      <span className="tile-icon">
        <Icon name="sparkle" size={20} />
      </span>
      <div className="session-banner-text">
        <h3>Check for new versions?</h3>
        <p className="muted">
          MySpace can ask GitHub now and then whether a new version is out. Nothing about you or your computer is sent,
          and it's the only time MySpace goes online. You can change this in Settings.
        </p>
      </div>
      <button type="button" className="button" onClick={() => setUpdates({ asked: true })}>
        Not now
      </button>
      <button type="button" className="button button-primary" onClick={() => setUpdates({ enabled: true })}>
        Check for updates
      </button>
    </section>
  );
}

function when(at: number): string {
  return new Date(at).toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' });
}

function statusText(u: UpdateState): string {
  switch (u.status) {
    case 'off':
      return 'Not checking. MySpace stays fully offline.';
    case 'checking':
      return 'Checking for a new version…';
    case 'up-to-date':
      return u.checkedAt
        ? `You're up to date. Checked ${when(u.checkedAt)}.`
        : "You'll hear when a new version is out.";
    case 'no-release':
      return 'No published version to compare with yet.';
    case 'available':
      return `Version ${u.latest} is out.`;
    case 'downloading':
      return `Downloading version ${u.latest}… ${u.progress ?? 0}%`;
    case 'ready':
      return `Version ${u.latest} is ready. It installs when MySpace restarts.`;
    case 'error':
      return u.error === 'offline' ? "Couldn't reach GitHub. Trying again later." : `Couldn't check: ${u.error}.`;
  }
}

export function UpdatesPanel({ updates, setUpdates, act, error }: Props): React.JSX.Element {
  const u = updates;
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h3>Updates</h3>
          <p className="muted">
            {u?.method === 'install'
              ? 'New versions download in the background and install when MySpace restarts.'
              : "You'll be told when a new version is out, with a link to download it."}{' '}
            Checks ask GitHub only; nothing about you or your computer is sent.
          </p>
        </div>
        <Switch
          label="Check for updates"
          checked={u?.enabled ?? false}
          disabled={!u}
          onChange={(on) => setUpdates({ enabled: on })}
        />
      </div>
      {u && (
        <div className="update-status">
          <p className={u.status === 'ready' || u.status === 'available' ? '' : 'muted'} aria-live="polite">
            {statusText(u)}
          </p>
          {u.status === 'downloading' && (
            <progress className="update-progress" max={100} value={u.progress ?? 0} aria-label="Download progress" />
          )}
          <div className="update-actions">
            {u.status === 'ready' && (
              <button type="button" className="button button-primary" onClick={() => act('restart')}>
                Restart to update
              </button>
            )}
            {u.status === 'available' && (
              <button type="button" className="button button-primary" onClick={() => act('download')}>
                <Icon name="arrow" size={16} /> Download {u.latest}
              </button>
            )}
            {u.enabled && u.status !== 'ready' && (
              <button
                type="button"
                className="button"
                disabled={u.status === 'checking' || u.status === 'downloading'}
                onClick={() => act('check')}
              >
                Check now
              </button>
            )}
          </div>
        </div>
      )}
      <ErrorNote error={error} />
    </section>
  );
}
