import type { Theme } from '../../../shared/ipc';
import { Icon, type IconName } from '../components/Icon';
import { Logo } from '../components/Logo';
import { PageHeader } from '../components/PageHeader';
import { UpdatesPanel } from '../components/Updates';
import type { useAppInfo, useUpdates } from '../hooks';

type Props = ReturnType<typeof useAppInfo> & { updates: ReturnType<typeof useUpdates> };

const PLATFORM_NAMES: Record<string, string> = { windows: 'Windows', linux: 'Linux', macos: 'macOS' };

const THEMES: { value: Theme; label: string; icon: IconName }[] = [
  { value: 'system', label: 'Match Windows', icon: 'monitor' },
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
];

export function SettingsPage({ info, setTheme, updates }: Props): React.JSX.Element {
  return (
    <div className="page">
      <PageHeader title="Settings" subtitle="Everything you change is saved and comes back when you restart." />

      <section className="panel">
        <h3>Appearance</h3>
        <div className="theme-picker" role="radiogroup" aria-label="Theme">
          {THEMES.map((t) => (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={info?.theme === t.value}
              className={`theme-option theme-${t.value}`}
              onClick={() => setTheme(t.value)}
            >
              <span className="theme-swatch">
                <span className="sw-side" />
                <span className="sw-main">
                  <span className="sw-line" />
                  <span className="sw-line short" />
                </span>
              </span>
              <span className="theme-label">
                <Icon name={t.icon} size={15} /> {t.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h3>Saved settings</h3>
            <p className="muted">Stored on this computer only, in a file you can back up.</p>
          </div>
          <button type="button" className="button" onClick={() => void window.api.revealSettingsFile()}>
            <Icon name="folder" size={16} /> Show in folder
          </button>
        </div>
        <code className="path">{info?.settingsFile ?? '…'}</code>
      </section>

      <UpdatesPanel {...updates} />

      <section className="panel about">
        <Logo size={44} />
        <div>
          <h3>MySpace</h3>
          <p className="muted">
            Version {info?.version ?? '…'} · {PLATFORM_NAMES[info?.platform ?? ''] ?? info?.platform ?? '…'}
          </p>
          <p className="muted small">
            No account, no servers, no tracking. Everything stays on this computer; the only request it ever makes is
            the update check, if you turn it on.
          </p>
        </div>
      </section>
    </div>
  );
}
