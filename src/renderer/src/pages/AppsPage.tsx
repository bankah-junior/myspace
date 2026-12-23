import { useEffect, useMemo, useRef, useState } from 'react';
import {
  END_HOLD_MS,
  type AppChoice,
  type AppRef,
  type BlockMode,
  type Schedule,
  type SessionMinutes,
} from '../../../shared/ipc';
import { dayName, describeDays, formatMinutes, parseMinutes, WEEK_ORDER } from '../../../shared/schedules';
import { AppIcon } from '../components/AppIcon';
import { Dot, Segmented, Switch } from '../components/controls';
import { Icon } from '../components/Icon';
import { ErrorNote, PageHeader } from '../components/PageHeader';
import { usePathIcons, type useBlocking } from '../hooks';

type Props = ReturnType<typeof useBlocking>;

type LengthKey = '25' | '50' | '60' | '120' | 'open';
const LENGTHS: { value: LengthKey; label: string; minutes: SessionMinutes }[] = [
  { value: '25', label: '25 min', minutes: 25 },
  { value: '50', label: '50 min', minutes: 50 },
  { value: '60', label: '1 hour', minutes: 60 },
  { value: '120', label: '2 hours', minutes: 120 },
  { value: 'open', label: 'Until I end it', minutes: null },
];

const MODES: { value: BlockMode; label: string; hint: string }[] = [
  { value: 'block', label: 'Block list', hint: 'Listed apps can’t be used' },
  { value: 'allow', label: 'Allow list', hint: 'Only listed apps can be used' },
];

const timeOfDay = (ms: number): string =>
  new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

function clock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0');
  return h ? `${h}:${mm}:${String(s).padStart(2, '0')}` : `${mm}:${String(s).padStart(2, '0')}`;
}

/** "today at 09:00", "tomorrow at 09:00" or "Mon at 09:00". */
function when(ms: number, now: number): string {
  const day = (t: number): number => new Date(t).setHours(0, 0, 0, 0);
  const diff = Math.round((day(ms) - day(now)) / 86_400_000);
  const prefix = diff === 0 ? 'today' : diff === 1 ? 'tomorrow' : dayName(new Date(ms).getDay());
  return `${prefix} at ${timeOfDay(ms)}`;
}

/** Ticks once a second while `on`, for live countdowns. */
function useNow(on: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [on]);
  return now;
}

export function AppsPage({ blocking: b, setBlocking, start, end, error }: Props): React.JSX.Element {
  const [length, setLength] = useState<LengthKey>('50');
  const [picking, setPicking] = useState(false);
  const session = b?.session ?? null;
  const now = useNow(true);
  const locked = session !== null;
  const mode = b?.mode ?? 'block';
  const list = mode === 'block' ? (b?.blockList ?? []) : (b?.allowList ?? []);
  const icons = usePathIcons(list.map((a) => a.path));
  const schedule = session?.scheduleId ? b?.schedules.find((s) => s.id === session.scheduleId) : undefined;

  const setList = (apps: AppRef[]): void => setBlocking(mode === 'block' ? { blockList: apps } : { allowList: apps });

  const add = (app: AppRef): void => {
    if (!list.some((a) => a.path.toLowerCase() === app.path.toLowerCase())) setList([...list, app]);
  };

  // During a session only the block list may grow; nothing may be removed or switched.
  const canAdd = !locked || mode === 'block';

  return (
    <div className="page">
      <PageHeader
        eyebrow="Protect"
        title="App blocking"
        subtitle="Start a focus session and the apps you block are minimised whenever they come to the front."
      />

      {b && !b.available && (
        <p className="note">App blocking needs Windows for now. Your lists are kept for when it arrives.</p>
      )}

      <section className={`hero-card ${session ? 'is-live' : ''}`}>
        <div className="hero-main">
          <div className="hero-state">
            <span className={`hero-badge ${session ? 'on' : ''}`}>
              <Icon name="apps" size={22} />
            </span>
            <div>
              <h2>{session ? 'Focus session on' : 'No focus session'}</h2>
              <p className="muted status-line">
                {session ? (
                  <>
                    <Dot tone="live" />
                    {session.endsAt ? `Until ${timeOfDay(session.endsAt)}` : 'Until you end it'}
                    {schedule ? ` · started by your ${describeDays(schedule.days).toLowerCase()} schedule` : ''}
                  </>
                ) : b?.nextScheduleAt ? (
                  `Next scheduled session ${when(b.nextScheduleAt, now)}.`
                ) : (
                  'Pick how long, then start. Or add a schedule below.'
                )}
              </p>
            </div>
          </div>
        </div>

        {session ? (
          <div className="session-body">
            <div className="session-clock">
              <span className="session-time">
                {session.endsAt ? clock(session.endsAt - now) : clock(now - session.startedAt)}
              </span>
              <span className="muted small">{session.endsAt ? 'left' : 'so far'}</span>
            </div>
            <div className="session-side">
              <p className="muted">
                {b && b.blockedCount > 0
                  ? `Blocked ${b.blockedCount === 1 ? 'once' : `${b.blockedCount} times`}, last ${b.lastBlocked}.`
                  : 'Nothing blocked yet. Keep it up.'}
              </p>
              <HoldButton label="Hold to end session" onDone={end} />
            </div>
          </div>
        ) : (
          <div className="session-start">
            <Segmented<LengthKey> label="Session length" value={length} options={LENGTHS} onChange={setLength} />
            <button
              type="button"
              className="button button-primary"
              disabled={!b?.available}
              onClick={() => start(LENGTHS.find((l) => l.value === length)?.minutes ?? 50)}
            >
              <Icon name="play" size={16} /> Start focus session
            </button>
            {list.length === 0 && mode === 'block' && (
              <span className="muted small">Your block list is empty, so nothing will be blocked yet.</span>
            )}
          </div>
        )}
      </section>

      <div className="grid-2">
        <section className="panel">
          <div className="panel-head">
            <h3>Apps</h3>
            <Segmented<BlockMode>
              label="List type"
              value={mode}
              options={MODES}
              disabled={locked}
              onChange={(m) => setBlocking({ mode: m })}
            />
          </div>
          <p className="muted small">
            {mode === 'block'
              ? 'These apps are minimised during a focus session.'
              : 'Only these apps (and Windows itself) can be used during a focus session.'}
          </p>
          {list.length === 0 ? (
            <p className="muted empty-note">
              {mode === 'block' ? 'No apps blocked yet.' : 'No apps allowed yet: every app would be blocked.'}
            </p>
          ) : (
            <ul className="app-list picked">
              {list.map((a) => (
                <li key={a.path} className="app-row">
                  <AppIcon name={a.name} icon={icons[a.path]} />
                  <div className="app-row-main">
                    <span className="app-row-name">{a.name}</span>
                    <span className="muted small app-row-path" title={a.path}>
                      {a.path}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Remove ${a.name}`}
                    title={locked ? 'Locked during a focus session' : 'Remove'}
                    disabled={locked}
                    onClick={() => setList(list.filter((x) => x.path !== a.path))}
                  >
                    <Icon name="close" size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {canAdd && !picking && (
            <button type="button" className="button" onClick={() => setPicking(true)}>
              <Icon name="plus" size={16} /> Add apps
            </button>
          )}
          {canAdd && picking && <AppPicker taken={list} onAdd={add} onClose={() => setPicking(false)} />}
          {locked && (
            <p className="muted small">
              {mode === 'block'
                ? 'During a session you can add apps, but not remove them.'
                : 'The allow list is locked during a session.'}
            </p>
          )}
        </section>

        <section className="panel">
          <h3>Schedules</h3>
          <p className="muted small">A schedule starts a focus session for you, every week.</p>
          <Schedules schedules={b?.schedules ?? []} locked={locked} onChange={(s) => setBlocking({ schedules: s })} />
        </section>
      </div>

      <section className="panel">
        <h3>How it works</h3>
        <ul className="facts facts-2">
          <li>
            <Icon name="check" size={16} /> A blocked app is minimised, never closed, so no work is lost.
          </li>
          <li>
            <Icon name="check" size={16} /> Ending a session early takes a {END_HOLD_MS / 1000}-second hold.
          </li>
          <li>
            <Icon name="check" size={16} /> MySpace and the Windows taskbar and desktop are never blocked.
          </li>
          <li>
            <Icon name="check" size={16} /> Apps running as administrator can’t be minimised by MySpace.
          </li>
        </ul>
      </section>

      <ErrorNote error={error} />
    </div>
  );
}

/** A button that must be held for END_HOLD_MS (mouse, touch, or Space / Enter). */
function HoldButton({ label, onDone }: { label: string; onDone: () => void }) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (!holding) return;
    const started = performance.now();
    let frame = 0;
    const tick = (): void => {
      const p = (performance.now() - started) / END_HOLD_MS;
      if (p >= 1) {
        setHolding(false);
        setProgress(0);
        done.current();
        return;
      }
      setProgress(p);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      setProgress(0);
    };
  }, [holding]);

  const stop = (): void => setHolding(false);
  const left = Math.ceil((1 - progress) * (END_HOLD_MS / 1000));
  return (
    <button
      type="button"
      className="button hold-button"
      style={{ '--hold': progress } as React.CSSProperties}
      onPointerDown={() => setHolding(true)}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          setHolding(true);
        }
      }}
      onKeyUp={stop}
      onBlur={stop}
    >
      <span className="hold-fill" aria-hidden="true" />
      <span className="hold-label">{holding ? `Keep holding… ${left}` : label}</span>
    </button>
  );
}

function AppPicker({ taken, onAdd, onClose }: { taken: AppRef[]; onAdd: (app: AppRef) => void; onClose: () => void }) {
  const [choices, setChoices] = useState<AppChoice[] | null>(null);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    void window.api.getAppChoices().then(setChoices);
  }, []);

  const takenPaths = useMemo(() => new Set(taken.map((a) => a.path.toLowerCase())), [taken]);
  const shown = (choices ?? []).filter(
    (c) => !takenPaths.has(c.path.toLowerCase()) && c.name.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  const icons = usePathIcons(shown.slice(0, 40).map((c) => c.path));

  const browse = (): void => {
    void window.api.browseApp().then((app) => {
      if (app) onAdd(app);
    });
  };

  return (
    <div className="picker">
      <div className="picker-head">
        <input
          className="text-input"
          type="search"
          placeholder="Find an app"
          value={filter}
          autoFocus
          onChange={(e) => setFilter(e.target.value)}
        />
        <button type="button" className="button" onClick={browse}>
          Browse…
        </button>
        <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
          <Icon name="close" size={16} />
        </button>
      </div>
      {choices === null ? (
        <p className="muted empty-note">Looking for apps…</p>
      ) : shown.length === 0 ? (
        <p className="muted empty-note">No apps to add. Use Browse… to pick a program file.</p>
      ) : (
        <ul className="picker-list">
          {shown.slice(0, 40).map((c) => (
            <li key={c.path}>
              <button
                type="button"
                className="picker-item"
                title={c.path}
                onClick={() => onAdd({ path: c.path, name: c.name })}
              >
                <AppIcon name={c.name} icon={icons[c.path]} />
                <span className="app-row-name">{c.name}</span>
                {c.open && <span className="chip-open">Open</span>}
                <Icon name="plus" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Schedules({
  schedules,
  locked,
  onChange,
}: {
  schedules: Schedule[];
  locked: boolean;
  onChange: (s: Schedule[]) => void;
}) {
  const update = (id: string, change: Partial<Schedule>): void =>
    onChange(schedules.map((s) => (s.id === id ? { ...s, ...change } : s)));

  const add = (): void => {
    const id = `s${Date.now().toString(36)}`;
    onChange([...schedules, { id, days: [1, 2, 3, 4, 5], start: 9 * 60, end: 12 * 60, enabled: true }]);
  };

  return (
    <>
      {schedules.length === 0 && <p className="muted empty-note">No schedules yet.</p>}
      <ul className="schedule-list">
        {schedules.map((s) => (
          <li key={s.id} className={`schedule ${s.enabled ? '' : 'is-off'}`}>
            <div className="schedule-top">
              <Switch
                label={`${describeDays(s.days)} ${formatMinutes(s.start)} to ${formatMinutes(s.end)}`}
                checked={s.enabled}
                disabled={locked}
                onChange={(on) => update(s.id, { enabled: on })}
              />
              <span className="schedule-summary">
                {describeDays(s.days)} · {formatMinutes(s.start)}–{formatMinutes(s.end)}
                {s.end < s.start ? ' (next day)' : ''}
              </span>
              <button
                type="button"
                className="icon-button"
                aria-label="Delete schedule"
                disabled={locked}
                onClick={() => onChange(schedules.filter((x) => x.id !== s.id))}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <div className="schedule-times">
              <TimeField
                label="From"
                value={s.start}
                disabled={locked}
                onChange={(v) => v !== s.end && update(s.id, { start: v })}
              />
              <span className="muted">to</span>
              <TimeField
                label="To"
                value={s.end}
                disabled={locked}
                onChange={(v) => v !== s.start && update(s.id, { end: v })}
              />
            </div>
            <div className="day-chips" role="group" aria-label="Days">
              {WEEK_ORDER.map((d) => {
                const on = s.days.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    className={`day-chip ${on ? 'on' : ''}`}
                    aria-pressed={on}
                    disabled={locked || (on && s.days.length === 1)}
                    onClick={() => update(s.id, { days: on ? s.days.filter((x) => x !== d) : [...s.days, d] })}
                  >
                    {dayName(d).slice(0, 2)}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
      {locked ? (
        <p className="muted small">Schedules are locked during a session.</p>
      ) : (
        schedules.length < 20 && (
          <button type="button" className="button" onClick={add}>
            <Icon name="plus" size={16} /> Add schedule
          </button>
        )
      )}
    </>
  );
}

function TimeField({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  disabled: boolean;
  onChange: (minutes: number) => void;
}) {
  return (
    <input
      className="text-input time-input"
      type="time"
      aria-label={label}
      value={formatMinutes(value)}
      disabled={disabled}
      onChange={(e) => {
        const m = parseMinutes(e.target.value);
        if (m !== null) onChange(m);
      }}
    />
  );
}
