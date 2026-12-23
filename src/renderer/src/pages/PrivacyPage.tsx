import type { CameraStatus } from '../../../shared/ipc';
import { Dot, Segmented, Switch, type DotTone } from '../components/controls';
import { Icon } from '../components/Icon';
import { ErrorNote, PageHeader } from '../components/PageHeader';
import type { useOnlooker } from '../hooks';

type Props = ReturnType<typeof useOnlooker>;

const CAMERA: Record<CameraStatus, { text: string; tone: DotTone }> = {
  off: { text: 'Camera off', tone: 'off' },
  starting: { text: 'Starting the camera…', tone: 'warn' },
  watching: { text: 'Watching', tone: 'live' },
  'no-camera': { text: 'No camera found', tone: 'alert' },
  denied: {
    text: 'Camera access is blocked. Allow desktop apps to use the camera in Windows Settings › Privacy & security › Camera.',
    tone: 'alert',
  },
  busy: { text: 'Another app is using the camera.', tone: 'alert' },
  error: { text: "The camera couldn't start.", tone: 'alert' },
};

export function PrivacyPage({ guard, setGuard, preview, error }: Props): React.JSX.Element {
  const enabled = guard?.enabled ?? false;
  const camera = CAMERA[guard?.camera ?? 'off'];
  const watching = guard?.camera === 'watching';

  return (
    <div className="page">
      <PageHeader
        eyebrow="Protect"
        title="Onlooker guard"
        subtitle="If someone else appears behind you, every screen is hidden until they’ve gone."
        actions={
          <button type="button" className="button" onClick={preview}>
            <Icon name="play" size={16} /> Preview
          </button>
        }
      />

      <section className={`hero-card guard-hero ${guard?.alert ? 'is-alert' : ''}`}>
        <div className="hero-main">
          <div className="hero-state">
            <div className={`radar ${enabled && watching ? 'is-live' : ''} ${guard?.alert ? 'is-alert' : ''}`}>
              <span className="radar-ring" />
              <span className="radar-ring delay" />
              <span className="radar-core">
                <Icon name="camera" size={22} />
              </span>
            </div>
            <div>
              <h2>
                {!enabled
                  ? 'Onlooker guard is off'
                  : guard?.alert
                    ? 'Someone else is in view'
                    : watching
                      ? 'You’re alone'
                      : camera.text}
              </h2>
              <p className="muted status-line">
                <Dot tone={enabled ? (guard?.alert ? 'alert' : camera.tone) : 'off'} />
                {enabled ? camera.text : 'Turn it on to watch for people behind you.'}
              </p>
            </div>
          </div>
          <Switch
            size="large"
            label="Onlooker guard"
            checked={enabled}
            disabled={!guard}
            onChange={(on) => setGuard({ enabled: on })}
          />
        </div>

        {enabled && watching && (
          <div className="face-meter" aria-label={`${guard?.faces ?? 0} faces in view`}>
            <div className="face-count">{guard?.faces ?? 0}</div>
            <div>
              <div className="face-label">face{guard?.faces === 1 ? '' : 's'} in view</div>
              <div className="face-dots">
                {[0, 1, 2].map((i) => (
                  <span key={i} className={i < (guard?.faces ?? 0) ? (i === 0 ? 'you' : 'other') : ''} />
                ))}
              </div>
            </div>
            <p className="muted small">Two or more faces for about a second hides your screens.</p>
          </div>
        )}
      </section>

      <div className="grid-2">
        <section className="panel">
          <h3>Bring the screens back</h3>
          <p className="muted">After they’ve gone.</p>
          <Segmented
            label="Bring the screens back"
            value={guard?.restore}
            disabled={!guard}
            onChange={(restore) => setGuard({ restore })}
            options={[
              { value: 'auto', label: 'Automatically' },
              { value: 'manual', label: 'When I choose' },
            ]}
          />
          <p className="muted small">
            {guard?.restore === 'manual'
              ? 'Your screens stay hidden until you click Show my screen.'
              : 'Your screens come back about 2 seconds after the other person leaves. You can also show them yourself.'}
          </p>
        </section>

        <section className="panel">
          <h3>Show the message on</h3>
          <p className="muted">The card with “Show my screen”.</p>
          <Segmented
            label="Show the message on"
            value={guard?.cardPlacement}
            disabled={!guard}
            onChange={(cardPlacement) => setGuard({ cardPlacement })}
            options={[
              { value: 'all', label: 'Every screen' },
              { value: 'main', label: 'Main screen' },
            ]}
          />
          <p className="muted small">Every screen is hidden either way, including screens you keep sharp.</p>
        </section>
      </div>

      <section className="panel promise">
        <Icon name="lock" size={20} />
        <div>
          <h3>What happens to your camera video</h3>
          <ul className="facts">
            <li>
              <Icon name="check" size={16} /> It’s checked on this computer and never saved or sent anywhere.
            </li>
            <li>
              <Icon name="check" size={16} /> Only faces are counted. No one is recognised.
            </li>
            <li>
              <Icon name="check" size={16} /> Your camera light stays on while the guard runs, so you always know.
            </li>
          </ul>
        </div>
      </section>

      <ErrorNote error={error} />
    </div>
  );
}
