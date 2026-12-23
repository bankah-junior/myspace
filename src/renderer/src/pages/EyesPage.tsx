import type { BreakStyle, EyeBreakState } from '../../../shared/ipc';
import { Dot, Segmented, Switch } from '../components/controls';
import { Icon } from '../components/Icon';
import { ErrorNote, PageHeader } from '../components/PageHeader';
import type { useEyeBreaks } from '../hooks';

type Props = ReturnType<typeof useEyeBreaks>;

const WORK_MS = 20 * 60_000;
const RING_R = 70;
const RING_C = 2 * Math.PI * RING_R;

const STYLES: { value: BreakStyle; label: string; hint: string; about: string }[] = [
  {
    value: 'card',
    label: 'Card',
    hint: 'In the corner',
    about:
      'A small card slides in at the corner of the screen you’re on, with the countdown. It never covers your work.',
  },
  {
    value: 'screen',
    label: 'Full screen',
    hint: 'Every screen',
    about: 'Every screen softly blurs with the countdown in the middle. The hardest to ignore.',
  },
  {
    value: 'notification',
    label: 'Notification',
    hint: 'Windows toast',
    about: 'A normal Windows notification. The quietest; the countdown still runs while your hands are off.',
  },
];

/** "12:34" */
function clock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function timeOfDay(ms: number): string {
  return new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function statusText(e: EyeBreakState): string {
  switch (e.phase) {
    case 'off':
      return 'Turn it on for a reminder after every 20 minutes of screen time.';
    case 'working':
      return 'Counting your screen time. Time away from the computer doesn’t count.';
    case 'held':
      return e.heldFor === 'call'
        ? 'A break is due. It will show when your call ends.'
        : 'A break is due. It will show when you leave full screen.';
    case 'resting':
      return e.handsOn
        ? 'Break time. The countdown is paused while you use the mouse or keyboard.'
        : 'Break time: look at something about 6 metres away.';
    case 'paused':
      return `Paused for your meeting until ${timeOfDay(e.pausedUntil ?? 0)}.`;
  }
}

function RingCenter({ e }: { e: EyeBreakState }) {
  switch (e.phase) {
    case 'working':
      return (
        <>
          <span className="eye-ring-big">{clock(e.untilBreakMs)}</span>
          <span className="muted small">until your next break</span>
        </>
      );
    case 'resting':
      return (
        <>
          <span className="eye-ring-big">{Math.ceil(e.restLeftMs / 1000)}s</span>
          <span className="muted small">look away</span>
        </>
      );
    case 'held':
      return (
        <>
          <span className="eye-ring-big small-text">Waiting</span>
          <span className="muted small">{e.heldFor === 'call' ? 'for your call' : 'for full screen'}</span>
        </>
      );
    case 'paused':
      return (
        <>
          <span className="eye-ring-big small-text">Paused</span>
          <span className="muted small">until {timeOfDay(e.pausedUntil ?? 0)}</span>
        </>
      );
    default:
      return (
        <>
          <span className="eye-ring-big">20:00</span>
          <span className="muted small">between breaks</span>
        </>
      );
  }
}

export function EyesPage({ eyes, setEyes, act, error }: Props): React.JSX.Element {
  const enabled = eyes?.enabled ?? false;
  const phase = eyes?.phase ?? 'off';
  const progress =
    phase === 'working'
      ? 1 - (eyes?.untilBreakMs ?? WORK_MS) / WORK_MS
      : phase === 'resting'
        ? 1 - (eyes?.restLeftMs ?? 0) / (eyes?.restMs ?? 1)
        : phase === 'held'
          ? 1
          : 0;
  const style = STYLES.find((s) => s.value === eyes?.style) ?? STYLES[0];
  const today = eyes?.today ?? { taken: 0, skipped: 0, snoozed: 0 };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Wellbeing"
        title="Eye breaks"
        subtitle="The 20-20-20 rule: after every 20 minutes of screen time, look about 6 metres away for 20 seconds."
      />

      <section className="hero-card">
        <div className="hero-main">
          <div className="hero-state">
            <span className={`hero-badge ${enabled ? 'on' : ''}`}>
              <Icon name="eye" size={22} />
            </span>
            <div>
              <h2>{enabled ? 'Eye breaks are on' : 'Eye breaks are off'}</h2>
              <p className="muted status-line">
                {enabled && <Dot tone={phase === 'resting' ? 'on' : phase === 'working' ? 'live' : 'off'} />}
                {eyes ? statusText(eyes) : '…'}
              </p>
            </div>
          </div>
          <Switch
            size="large"
            label="Eye breaks"
            checked={enabled}
            disabled={!eyes}
            onChange={(on) => setEyes({ enabled: on })}
          />
        </div>

        <div className={`eye-body ${enabled ? '' : 'is-off'}`}>
          <div className={`eye-ring phase-${phase}`}>
            <svg viewBox="0 0 160 160" aria-hidden="true">
              <defs>
                <linearGradient id="eye-ring-gradient" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="var(--accent)" />
                  <stop offset="1" stopColor="var(--accent-2)" />
                </linearGradient>
              </defs>
              <circle className="eye-ring-track" cx="80" cy="80" r={RING_R} />
              <circle
                className="eye-ring-progress"
                cx="80"
                cy="80"
                r={RING_R}
                style={{ strokeDasharray: RING_C, strokeDashoffset: RING_C * (1 - Math.min(1, Math.max(0, progress))) }}
              />
            </svg>
            <div className="eye-ring-center">{eyes && <RingCenter e={eyes} />}</div>
          </div>

          <div className="eye-side">
            <div className="eye-actions">
              {phase === 'paused' ? (
                <button type="button" className="button" onClick={() => act('resume')}>
                  <Icon name="play" size={16} /> Resume eye breaks
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="button"
                    disabled={!enabled || phase === 'resting'}
                    onClick={() => act('now')}
                  >
                    <Icon name="eye" size={16} /> Take a break now
                  </button>
                  <button
                    type="button"
                    className="button"
                    disabled={!enabled}
                    title="No eye breaks for the next hour"
                    onClick={() => act('meeting')}
                  >
                    <Icon name="clock" size={16} /> In a meeting (1 hour)
                  </button>
                </>
              )}
            </div>
            <div className="eye-today">
              <span className="muted small">Today</span>
              <div className="eye-counts">
                <Count value={today.taken} label="taken" tone="good" />
                <Count value={today.snoozed} label="snoozed" />
                <Count value={today.skipped} label="skipped" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid-2">
        <section className="panel">
          <h3>How you’re reminded</h3>
          <Segmented<BreakStyle>
            label="Reminder"
            value={eyes?.style}
            disabled={!eyes}
            onChange={(s) => setEyes({ style: s })}
            options={STYLES.map(({ value, label, hint }) => ({ value, label, hint }))}
          />
          <p className="muted small">{style?.about}</p>
          {enabled && phase === 'working' && (
            <button type="button" className="link" onClick={() => act('now')}>
              Try it now <Icon name="arrow" size={14} />
            </button>
          )}
        </section>

        <section className="panel">
          <h3>How it works</h3>
          <ul className="facts">
            <li>
              <Icon name="check" size={16} /> The 20 seconds only count while your hands are off the mouse and keyboard.
            </li>
            <li>
              <Icon name="check" size={16} /> Waits during calls and full-screen films, games and presentations.
            </li>
            <li>
              <Icon name="check" size={16} /> Five minutes away from the computer counts as a break.
            </li>
            <li>
              <Icon name="check" size={16} /> Snooze up to twice in a row, skip, or pause for a meeting.
            </li>
          </ul>
        </section>
      </div>

      <ErrorNote error={error} />
    </div>
  );
}

function Count({ value, label, tone }: { value: number; label: string; tone?: 'good' }) {
  return (
    <span className={`eye-count ${tone === 'good' ? 'good' : ''}`}>
      <b>{value}</b> {label}
    </span>
  );
}
