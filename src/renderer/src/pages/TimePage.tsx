import { useState } from 'react';
import type { IdleMinutes } from '../../../shared/ipc';
import { Dot, Segmented, Switch } from '../components/controls';
import { Icon } from '../components/Icon';
import { ErrorNote, PageHeader } from '../components/PageHeader';
import { useWeekReport, type useTime, type WeekReport } from '../hooks';
import { appTotals, formatDuration, shortDay, weekBars, type AppTotal } from '../timeFormat';

type Props = ReturnType<typeof useTime>;

const TOP_APPS_TODAY = 6;
const CHART_APPS = 4;

export function TimePage({ time, setTime, error }: Props): React.JSX.Element {
  const { week, clear } = useWeekReport(time);
  const enabled = time?.enabled ?? false;
  const today = week ? appTotals(week.report, [week.today]) : [];
  const todayMs = today.reduce((sum, a) => sum + a.ms, 0);
  const weekMs = week ? appTotals(week.report, week.week).reduce((sum, a) => sum + a.ms, 0) : 0;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Insights"
        title="Time tracking"
        subtitle="See where your day actually goes, app by app. Only app names and times are kept, on this computer."
      />

      <section className="hero-card">
        <div className="hero-main">
          <div className="hero-state">
            <span className={`hero-badge ${enabled ? 'on' : ''}`}>
              <Icon name="chart" size={22} />
            </span>
            <div>
              <h2>{enabled ? 'Time tracking is on' : 'Time tracking is off'}</h2>
              <p className="muted status-line">
                {time && !time.available ? (
                  'Time tracking isn’t available on this system yet.'
                ) : enabled ? (
                  <>
                    <Dot tone={time?.status === 'counting' ? 'live' : 'off'} />
                    {statusText(time)}
                  </>
                ) : (
                  'Turn it on to count the time you spend in each app.'
                )}
              </p>
            </div>
          </div>
          <Switch
            size="large"
            label="Time tracking"
            checked={enabled}
            disabled={!time?.available}
            onChange={(on) => setTime({ enabled: on })}
          />
        </div>

        <div className="time-stats">
          <Stat label="Today" value={formatDuration(todayMs)} />
          <Stat label="This week" value={formatDuration(weekMs)} />
          <Stat label="Most used today" value={today[0]?.name ?? '—'} text />
        </div>
      </section>

      <div className="grid-2">
        <section className="panel">
          <div className="panel-head">
            <h3>Today</h3>
            {today.length > TOP_APPS_TODAY && (
              <span className="muted small">+{today.length - TOP_APPS_TODAY} more</span>
            )}
          </div>
          {today.length === 0 ? (
            <p className="muted empty-note">
              {enabled ? 'Nothing counted yet today. Keep working; it fills in as you go.' : 'No time counted today.'}
            </p>
          ) : (
            <ul className="app-list">
              {today.slice(0, TOP_APPS_TODAY).map((a) => (
                <AppRow
                  key={a.id}
                  app={a}
                  max={today[0]?.ms ?? 1}
                  icon={week?.icons[a.id]}
                  live={time?.status === 'counting' && time.current === a.name}
                />
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h3>This week</h3>
          {week ? <WeekChart week={week} /> : <p className="muted empty-note">Loading…</p>}
        </section>
      </div>

      <div className="grid-2">
        <section className="panel">
          <h3>When you step away</h3>
          <p className="muted">Stop counting after this long without mouse or keyboard input.</p>
          <Segmented<IdleMinutes>
            label="Idle limit"
            value={time?.idleMinutes}
            disabled={!time}
            onChange={(idleMinutes) => setTime({ idleMinutes })}
            options={[2, 5, 10, 15].map((m) => ({ value: m as IdleMinutes, label: `${m} min` }))}
          />
          <ul className="facts">
            <li>
              <Icon name="check" size={16} /> The minutes spent waiting for the limit aren’t counted either.
            </li>
            <li>
              <Icon name="check" size={16} /> Films, games and presentations in full screen keep counting.
            </li>
            <li>
              <Icon name="check" size={16} /> A locked screen stops counting straight away.
            </li>
          </ul>
        </section>

        <HistoryPanel onClear={clear} />
      </div>

      <ErrorNote error={error} />
    </div>
  );
}

function statusText(time: Props['time']): string {
  switch (time?.status) {
    case 'counting':
      return `Counting time in ${time.current ?? 'this app'}`;
    case 'away':
      return 'Paused while you’re away';
    case 'paused':
      return 'Paused: nothing to count right now';
    default:
      return 'Starting…';
  }
}

function Stat({ label, value, text = false }: { label: string; value: string; text?: boolean }) {
  return (
    <div className="time-stat">
      <span className={`time-stat-value ${text ? 'is-text' : ''}`} title={value}>
        {value}
      </span>
      <span className="muted small">{label}</span>
    </div>
  );
}

/** A stable colour for an app without an icon, from its name. */
function hue(name: string): number {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

function AppIcon({ name, icon }: { name: string; icon: string | undefined }) {
  return icon ? (
    <img className="app-row-icon" src={icon} alt="" />
  ) : (
    <span className="app-row-icon letter" style={{ background: `hsl(${hue(name)} 55% 50%)` }} aria-hidden="true">
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

function AppRow({ app, max, icon, live }: { app: AppTotal; max: number; icon: string | undefined; live: boolean }) {
  return (
    <li className="app-row">
      <AppIcon name={app.name} icon={icon} />
      <div className="app-row-main">
        <div className="app-row-top">
          <span className="app-row-name">
            {app.name}
            {live && <Dot tone="live" />}
          </span>
          <span className="app-row-time">{formatDuration(app.ms)}</span>
        </div>
        <div className="app-row-bar">
          <span style={{ width: `${Math.max(2, (app.ms / max) * 100)}%` }} />
        </div>
      </div>
    </li>
  );
}

function WeekChart({ week }: { week: WeekReport }) {
  const { top, bars } = weekBars(week.report, week.week, CHART_APPS);
  const max = Math.max(1, ...bars.map((b) => b.totalMs));
  const hasOther = bars.some((b) => b.other > 0);

  if (top.length === 0) return <p className="muted empty-note">No time counted this week yet.</p>;

  return (
    <div className="week-chart">
      <div className="bars">
        {bars.map((b) => (
          <div
            key={b.day}
            className={`bar-col ${b.day === week.today ? 'today' : ''}`}
            title={`${shortDay(b.day)}: ${formatDuration(b.totalMs)}`}
          >
            <div className="bar-area">
              <span className="bar-total">{b.totalMs ? formatDuration(b.totalMs) : ''}</span>
              {/* 80% at most, leaving room for the total above the tallest bar. */}
              <div className="bar" style={{ height: `${(b.totalMs / max) * 80}%` }}>
                {b.parts.map((ms, i) =>
                  ms > 0 ? <span key={i} className={`seg app-c${i}`} style={{ flexGrow: ms }} /> : null,
                )}
                {b.other > 0 && <span className="seg app-c-other" style={{ flexGrow: b.other }} />}
              </div>
            </div>
            <span className="bar-day">{shortDay(b.day)}</span>
          </div>
        ))}
      </div>
      <div className="legend">
        {top.map((t, i) => (
          <span key={t.id}>
            <i className={`app-c${i}`} /> {t.name}
          </span>
        ))}
        {hasOther && (
          <span>
            <i className="app-c-other" /> Other apps
          </span>
        )}
      </div>
    </div>
  );
}

function HistoryPanel({ onClear }: { onClear: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const [cleared, setCleared] = useState(false);

  return (
    <section className="panel">
      <h3>Your history</h3>
      <ul className="facts">
        <li>
          <Icon name="lock" size={16} /> Kept only on this computer, never uploaded.
        </li>
        <li>
          <Icon name="check" size={16} /> App names and times only. Window titles and screen contents are never
          recorded.
        </li>
        <li>
          <Icon name="check" size={16} /> Kept until you clear it.
        </li>
      </ul>
      {confirming ? (
        <div className="confirm-row">
          <span className="small">Delete all your time history? This can’t be undone.</span>
          <button
            type="button"
            className="button button-danger"
            onClick={() => {
              void onClear().then(() => {
                setConfirming(false);
                setCleared(true);
              });
            }}
          >
            Delete history
          </button>
          <button type="button" className="button" onClick={() => setConfirming(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <div className="confirm-row">
          <button
            type="button"
            className="button"
            onClick={() => {
              setCleared(false);
              setConfirming(true);
            }}
          >
            Clear history…
          </button>
          {cleared && <span className="muted small">History cleared.</span>}
        </div>
      )}
    </section>
  );
}
